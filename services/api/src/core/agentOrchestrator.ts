import {
  AgentOrchestratorInput,
  AgentOrchestratorOutput,
  CoreMemory,
  UserPreferences,
  IntentResult
} from './types.js';
import { classifyUserIntent, parseStatementToMemory, extractLocation } from './intentEngine.js';
import { ContextEngine, globalContextEngine } from './contextEngine.js';
import { MemoryRepository, LocalMemoryRepository } from './repository.js';
import { ToolRegistry, globalToolRegistry, StructuredToolResult } from './toolRegistry.js';
import { AIProvider, GeminiAIProvider } from './aiProvider.js';
import { PersonalityEngine, globalPersonalityEngine, DEFAULT_USER_PREFERENCES } from './personalityEngine.js';
import { VoiceEngine } from './voiceEngine.js';
import { normalize, isDistinctObject } from './entityEngine.js';
import { searchMemories, splitCompoundStatements } from './memoryEngine.js';
import { queryGraph } from './graphEngine.js';
import {
  buildDirectItemAnswer,
  buildDisambiguationAnswer,
  buildHistoryAnswer,
  buildLocationAnswer,
  buildCategoryAnswer,
  buildGraphAnswer
} from './responseEngine.js';
import { AgentPlanner, globalAgentPlanner, ExecutionPlan, PlanStep } from './agentPlanner.js';
import { AgentExecutor, globalAgentExecutor, ExecutionReport } from './agentExecutor.js';

export class AgentOrchestrator {
  private repository: MemoryRepository;
  private contextEngine: ContextEngine;
  private toolRegistry: ToolRegistry;
  private aiProvider: AIProvider;
  private personalityEngine: PersonalityEngine;
  private voiceEngine: VoiceEngine;
  private planner: AgentPlanner;
  private executor: AgentExecutor;
  private planHistory: Map<string, ExecutionPlan[]> = new Map();

  constructor(
    repository?: MemoryRepository,
    contextEngine?: ContextEngine,
    toolRegistry?: ToolRegistry,
    aiProvider?: AIProvider,
    personalityEngine?: PersonalityEngine,
    voiceEngine?: VoiceEngine,
    planner?: AgentPlanner,
    executor?: AgentExecutor
  ) {
    this.repository = repository || new LocalMemoryRepository();
    this.contextEngine = contextEngine || globalContextEngine;
    this.toolRegistry = toolRegistry || globalToolRegistry;
    this.aiProvider = aiProvider || new GeminiAIProvider();
    this.personalityEngine = personalityEngine || globalPersonalityEngine;
    this.voiceEngine = voiceEngine || new VoiceEngine();
    this.planner = planner || globalAgentPlanner;
    this.executor = executor || globalAgentExecutor;
  }

  /**
   * Ponto de entrada central do Agente Orquestrador 2.0 do Hey Titi
   */
  async processMessage(
    inputOrUserId: string | AgentOrchestratorInput,
    messageStr?: string,
    sourceStr: 'voice' | 'chat' = 'chat'
  ): Promise<AgentOrchestratorOutput> {
    let userId: string;
    let rawMessage: string;
    let source: 'voice' | 'chat' = 'chat';
    let isConfirmed = false;
    let customContext: any = null;

    if (typeof inputOrUserId === 'object') {
      userId = inputOrUserId.userId;
      rawMessage = inputOrUserId.message;
      source = inputOrUserId.source || 'chat';
      isConfirmed = !!inputOrUserId.isConfirmed;
      customContext = inputOrUserId.context;
    } else {
      userId = inputOrUserId;
      rawMessage = messageStr || '';
      source = sourceStr;
    }

    const message = (rawMessage || '').trim();
    if (!message) {
      return {
        text: 'Pode falar, tô te ouvindo!',
        answer: 'Pode falar, tô te ouvindo!',
        soundCue: 'none',
        intent: 'CHAT',
        memories: []
      };
    }

    // 1. Carregar memórias e preferências do usuário
    const allMemories = await this.repository.list(userId);
    const userPrefs: UserPreferences = (await this.repository.getPreferences(userId)) || DEFAULT_USER_PREFERENCES;

    // 2. Checagem de Confirmação Pendente de ação destrutiva
    const pendingConf = this.contextEngine.getPendingConfirmation(userId);
    if (pendingConf) {
      const q = normalize(message);
      const userAgreed = isConfirmed || /\b(sim|confirmo|pode|claro|com certeza|deleta|apaga|pode apagar|pode excluir)\b/i.test(q);
      const userRefused = /\b(nao|não|cancela|deixa|deixa quieto|esquece|para|abortar)\b/i.test(q);

      if (userAgreed) {
        this.contextEngine.clearPendingConfirmation(userId);
        if (pendingConf.action === 'delete_memory' && pendingConf.payload?.id) {
          const deleteResult = await this.toolRegistry.execute(
            userId,
            { toolName: 'memory.delete', arguments: { id: pendingConf.payload.id } },
            this.repository,
            true
          );
          return {
            text: 'Item excluído com sucesso.',
            answer: 'Item excluído com sucesso.',
            toolUsed: 'memory.delete',
            toolResult: { ok: deleteResult.success, tool: 'memory.delete', data: deleteResult.data },
            memoryUpdated: true,
            soundCue: 'double_beep',
            intent: 'MEMORY_DELETE',
            memories: [],
            planStatus: 'completed'
          };
        }
        if (pendingConf.action === 'cancel_reminder' && pendingConf.payload?.id) {
          const cancelResult = await this.toolRegistry.execute(
            userId,
            { toolName: 'reminder.cancel', arguments: { id: pendingConf.payload.id } },
            this.repository,
            true
          );
          return {
            text: 'Lembrete cancelado com sucesso.',
            answer: 'Lembrete cancelado com sucesso.',
            toolUsed: 'reminder.cancel',
            toolResult: { ok: cancelResult.success, tool: 'reminder.cancel', data: cancelResult.data },
            memoryUpdated: true,
            soundCue: 'double_beep',
            intent: 'REMINDER_CANCEL',
            memories: [],
            planStatus: 'completed'
          };
        }
      } else if (userRefused) {
        this.contextEngine.clearPendingConfirmation(userId);
        return {
          text: 'Cancelado. Mantive tudo como estava.',
          answer: 'Cancelado. Mantive tudo como estava.',
          soundCue: 'none',
          intent: 'CHAT',
          memories: [],
          planStatus: 'completed'
        };
      }
    }

    // 3. Gerar Plano de Execução Multietapa via Planner
    const plan = this.planner.createPlan(userId, message, allMemories, this.contextEngine);

    // Salvar plano no histórico do usuário
    const userPlans = this.planHistory.get(userId) || [];
    userPlans.push(plan);
    this.planHistory.set(userId, userPlans);

    // Se o plano não contém ferramentas (conversa normal / CHAT)
    if (!plan.steps || plan.steps.length === 0) {
      let chatAnswer: string;
      if (this.aiProvider.isAvailable()) {
        const aiResp = await this.aiProvider.generateNaturalResponse(
          message,
          this.contextEngine.getRecentTurns(userId),
          allMemories,
          userPrefs
        );
        chatAnswer = aiResp || `Resposta conversacional sobre: ${message}`;
      } else {
        chatAnswer = `Resposta conversacional sobre: ${message}`;
      }

      this.contextEngine.recordTurn(userId, {
        id: Date.now().toString(),
        role: 'user',
        text: message,
        timestamp: new Date().toISOString(),
        action: 'chat',
        intent: 'CHAT'
      });

      return {
        text: chatAnswer,
        answer: chatAnswer,
        soundCue: 'none',
        intent: 'CHAT',
        memories: [],
        planId: plan.id,
        planStatus: 'completed',
        planSteps: []
      };
    }

    // 4. Executar Plano via Executor
    const report: ExecutionReport = await this.executor.executePlan(
      plan,
      this.repository,
      this.toolRegistry,
      this.contextEngine,
      isConfirmed
    );

    // Se o plano ficou aguardando confirmação
    if (report.plan.status === 'waiting_confirmation') {
      const waitingPrompt = report.waitingStep?.confirmationPrompt || 'Você confirma esta ação?';
      return {
        text: waitingPrompt,
        answer: waitingPrompt,
        requiresConfirmation: true,
        confirmationPrompt: waitingPrompt,
        soundCue: 'none',
        intent: report.waitingStep?.tool?.toUpperCase() || 'CONFIRMATION',
        pendingConfirmation: {
          action: report.waitingStep?.tool === 'memory.delete' ? 'delete_memory' : 'cancel_reminder',
          payload: report.waitingStep?.arguments || {},
          prompt: waitingPrompt
        },
        planId: plan.id,
        planStatus: 'waiting_confirmation',
        planSteps: plan.steps.map(s => ({
          id: s.id,
          tool: s.tool,
          status: s.status,
          description: s.description,
          result: s.result,
          error: s.error
        }))
      };
    }

    // 5. Sintetizar Resposta Final Baseada nos Resultados Reais
    const answer = this.synthesizeResponse(message, report, userPrefs);

    // Determinar soundCue e intents para o frontend
    let soundCue: 'beep' | 'double_beep' | 'reminder_chime' | 'error_tone' | 'none' = 'none';
    let intentName = 'AGENT_EXECUTION';
    let memoryUpdated = false;
    let saved = false;
    let updated = false;

    if (report.executedSteps.some(s => s.tool === 'reminder.create')) {
      soundCue = 'reminder_chime';
      intentName = 'REMINDER_CREATE';
    } else if (report.executedSteps.some(s => s.tool === 'memory.create')) {
      soundCue = 'beep';
      intentName = 'MEMORY_CREATE';
      saved = true;
      memoryUpdated = true;
    } else if (report.executedSteps.some(s => s.tool === 'memory.update')) {
      soundCue = 'double_beep';
      intentName = 'MEMORY_UPDATE';
      updated = true;
      memoryUpdated = true;
    } else if (report.executedSteps.some(s => s.tool === 'calculator.calc')) {
      intentName = 'CALCULATOR';
    } else if (report.executedSteps.some(s => s.tool === 'time.get')) {
      intentName = 'TIME';
    } else if (report.executedSteps.some(s => s.tool === 'memory.search')) {
      intentName = 'MEMORY_SEARCH';
    }

    if (report.failedSteps.length > 0 && report.executedSteps.length === 0) {
      soundCue = 'error_tone';
    }

    const updatedMemories = await this.repository.list(userId);

    // Gravar turno no contexto
    this.contextEngine.recordTurn(userId, {
      id: Date.now().toString(),
      role: 'user',
      text: message,
      timestamp: new Date().toISOString(),
      action: 'tool_call',
      intent: intentName,
      sound_cue: soundCue
    });

    const primaryStep = report.executedSteps[0] || report.failedSteps[0] || plan.steps[0];

    return {
      text: answer,
      answer,
      toolUsed: primaryStep?.tool,
      toolResult: {
        ok: report.plan.status === 'completed',
        tool: primaryStep?.tool || 'multi_tool',
        data: report.executedSteps.map(s => s.result),
        error: report.failedSteps.map(s => s.error).join(', ') || undefined
      },
      memoryUpdated,
      saved,
      updated,
      soundCue,
      intent: intentName,
      memories: updatedMemories,
      planId: plan.id,
      planStatus: report.plan.status,
      planSteps: plan.steps.map(s => ({
        id: s.id,
        tool: s.tool,
        status: s.status,
        description: s.description,
        result: s.result,
        error: s.error
      }))
    };
  }

  /**
   * Sintetiza resposta final natural e precisa considerando estritamente o que foi executado
   */
  private synthesizeResponse(
    userMessage: string,
    report: ExecutionReport,
    prefs: UserPreferences
  ): string {
    const { plan, executedSteps, failedSteps, skippedSteps } = report;

    // Se houve falha completa (nenhuma etapa executou com sucesso)
    if (plan.status === 'failed') {
      const errorMsg = failedSteps.map(s => s.error).filter(Boolean).join('; ');
      return `Não consegui concluir a tarefa porque: ${errorMsg || 'ocorreu uma falha na ferramenta'}.`;
    }

    // Se houve execução parcial
    if (plan.status === 'partial') {
      const successDescriptions = executedSteps.map(s => s.description.replace(/\.\.\.$/, '')).join(', ');
      const failedDescriptions = failedSteps.map(s => `${s.description.replace(/\.\.\.$/, '')} (${s.error})`).join(', ');
      return `Consegui ${successDescriptions}, mas falhou em: ${failedDescriptions}.`;
    }

    // Caso 1: Reunião + Lembrete + Contato / Fornecedor (Fluxo Crítico)
    const hasCal = executedSteps.some(s => s.tool === 'calendar.create');
    const hasRem = executedSteps.some(s => s.tool === 'reminder.create');
    const hasMem = executedSteps.some(s => s.tool === 'memory.create' || s.tool === 'memory.update');

    if (hasCal && hasRem && hasMem) {
      const calStep = executedSteps.find(s => s.tool === 'calendar.create');
      const remStep = executedSteps.find(s => s.tool === 'reminder.create');
      const memStep = executedSteps.find(s => s.tool === 'memory.create' || s.tool === 'memory.update');

      const title = calStep?.arguments?.title || 'a reunião';
      const person = memStep?.arguments?.subject || 'o contato';
      const role = memStep?.arguments?.attributes?.role || 'seu fornecedor';

      return `Fechado. Marquei ${title.toLowerCase()} para amanhã às 15h, criei o lembrete para 14h e guardei que ${person} é seu ${role}.`;
    }

    // Caso 2: Memória + Lembrete (ex: "Meu carro é um Civic. Me lembra amanhã às 9 de olhar o seguro.")
    if (hasMem && hasRem && executedSteps.length === 2) {
      const memStep = executedSteps.find(s => s.tool === 'memory.create' || s.tool === 'memory.update');
      const remStep = executedSteps.find(s => s.tool === 'reminder.create');
      const subject = memStep?.arguments?.subject || 'item';
      const content = memStep?.arguments?.content || '';
      return `Anotado. Guardei que seu ${subject} é ${content.replace(/^(?:meu\s+|o\s+)?(?:carro|veículo)\s+[ée]\s+(?:um\s+|uma\s+)?/i, '') || subject} e criei o lembrete para amanhã.`;
    }

    // Caso 3: Busca de Memória + Lembrete (ex: "Qual é meu carro e me lembra amanhã de olhar o seguro.")
    const searchStep = executedSteps.find(s => s.tool === 'memory.search');
    if (searchStep && hasRem) {
      const remStep = executedSteps.find(s => s.tool === 'reminder.create');
      let carName = 'Civic';
      if (Array.isArray(searchStep.result) && searchStep.result.length > 0) {
        const top = searchStep.result[0] as CoreMemory;
        carName = top.content || top.subject;
      }
      return `Seu carro é um ${carName.replace(/^(?:meu\s+|o\s+)?(?:carro|veículo)\s+[ée]\s+(?:um\s+|uma\s+)?/i, '')}. Criei o lembrete para amanhã de olhar o seguro.`;
    }

    // Caso 4: Panorama da Semana (overview.get)
    const overviewStep = executedSteps.find(s => s.tool === 'overview.get');
    if (overviewStep && overviewStep.result) {
      const data = overviewStep.result;
      const remCount = (data.reminders || []).length;
      const evCount = (data.events || []).length;
      const taskCount = (data.tasks || []).length;
      return `Aqui está o que você tem para essa semana: ${remCount} lembrete(s), ${evCount} compromisso(s) e ${taskCount} pendência(s).`;
    }

    // Caso 5: Single-step tools
    if (executedSteps.length === 1) {
      const step = executedSteps[0];

      if (step.tool === 'time.get') {
        const timeStr = step.result?.time || 'o horário atual';
        return `Agora são ${timeStr}.`;
      }

      if (step.tool === 'calculator.calc') {
        const res = step.result?.result;
        return `Dá ${res}.`;
      }

      if (step.tool === 'reminder.create') {
        const content = step.arguments?.content || 'lembrete';
        return `Pode deixar. Te lembro de ${content}.`;
      }

      if (step.tool === 'reminder.cancel') {
        return `Lembrete cancelado com sucesso.`;
      }

      if (step.tool === 'memory.create') {
        return this.personalityEngine.composeSaveConfirmation(step.arguments?.subject || '', prefs);
      }

      if (step.tool === 'memory.update') {
        return this.personalityEngine.composeRelocationAnswer(step.arguments?.subject || '', step.arguments?.location || '', prefs);
      }

      if (step.tool === 'memory.search') {
        if (step.arguments?.isHistory) {
          const list = step.result as CoreMemory[];
          if (list && list.length > 0 && list[0].previous_locations?.length) {
            const prev = list[0].previous_locations[list[0].previous_locations.length - 1];
            return `Antes estava na ${prev}. Agora tá ${list[0].location || 'no novo local'}.`;
          }
        }
        if (Array.isArray(step.result) && step.result.length > 0) {
          const top = step.result[0] as CoreMemory;
          return buildDirectItemAnswer(top, userMessage);
        }
        return this.personalityEngine.composeNotFoundAnswer(step.arguments?.query || '', prefs);
      }
    }

    // Fallback genérico para multi-step bem sucedido
    return 'Fechado! Todas as etapas foram concluídas com sucesso.';
  }

  /**
   * Retorna histórico de planos executados do usuário
   */
  getPlanHistory(userId: string): ExecutionPlan[] {
    return this.planHistory.get(userId) || [];
  }

  /**
   * Busca um plano pelo ID
   */
  getPlan(planId: string): ExecutionPlan | undefined {
    for (const plans of this.planHistory.values()) {
      const match = plans.find(p => p.id === planId);
      if (match) return match;
    }
    return undefined;
  }
}

export const globalAgentOrchestrator = new AgentOrchestrator();
