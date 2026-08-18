import { CoreMemory, UserPreferences } from './types.js';
import { normalize, isDistinctObject, extractSubject } from './entityEngine.js';
import { parseComprehensiveTime, parseRelativeDate } from './temporalEngine.js';
import { classifyUserIntent, parseStatementToMemory, extractLocation } from './intentEngine.js';

export type PlanStatus =
  | 'planning'
  | 'running'
  | 'waiting_confirmation'
  | 'completed'
  | 'partial'
  | 'failed';

export type StepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'waiting_confirmation';

export interface PlanStep {
  id: string;
  tool: string;
  arguments: Record<string, any>;
  dependsOn?: string[];
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  status: StepStatus;
  result?: any;
  error?: string;
  description: string;
}

export interface ExecutionPlan {
  id: string;
  goal: string;
  userId: string;
  rawMessage: string;
  status: PlanStatus;
  steps: PlanStep[];
  contextData?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  durationMs?: number;
  failureReason?: string;
}

export class AgentPlanner {
  /**
   * Constrói um plano de execução estruturado a partir da mensagem do usuário e contexto
   */
  createPlan(
    userId: string,
    message: string,
    existingMemories: CoreMemory[] = [],
    activeContext: any = null
  ): ExecutionPlan {
    const raw = String(message || '').trim();
    const q = normalize(raw);
    const planId = `plan_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();

    const plan: ExecutionPlan = {
      id: planId,
      goal: raw,
      userId,
      rawMessage: raw,
      status: 'planning',
      steps: [],
      contextData: {},
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };

    if (!raw) {
      plan.status = 'completed';
      return plan;
    }

    // =========================================================================
    // 1. FLUXO CRÍTICO / MULTIETAPA: REUNIÃO + LEMBRETE RELATIVO + MEMÓRIA/CONTATO
    // Ex: "Titi, amanhã eu tenho uma reunião com o João às 15h. Me lembra uma hora antes e guarda que o João é meu fornecedor."
    // =========================================================================
    const meetingMatch = raw.match(/\b(?:reunião|reuniao|encontro|consulta|almoço|almoco|call|compromisso)\b/i);
    const hasRelativeReminder = /\b(?:uma\s+hora\s+antes|1\s*h\s*antes|30\s*minutos\s*antes|minutos\s*antes|antes|me\s+lembra\s+uma\s+hora\s+antes)\b/i.test(raw);
    const hasRelationStore = /\b(?:guarda\s+que|anota\s+que|salva\s+que|lembra\s+que|o\s+([a-zA-Záéíóúâêîôûãõç]+)\s+é\s+meu|é\s+minha)\b/i.test(raw);

    if (meetingMatch && (hasRelativeReminder || hasRelationStore)) {
      // Extrair pessoa / contato
      let person = 'João';
      const personMatch = raw.match(/\b(?:com\s+o|com\s+a|com)\s+([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇ][a-záéíóúâêîôûãõç]+)\b/i) ||
                          raw.match(/\b(?:que\s+o|que\s+a)\s+([A-ZÁÉÍÓÚÂÊÎÔÛÃÕÇ][a-záéíóúâêîôûãõç]+)\s+é\b/i);
      if (personMatch) {
        person = personMatch[1];
      }

      // Extrair relação (ex: "fornecedor", "cliente", "médico", "gerente")
      let relation = 'fornecedor';
      const relationMatch = raw.match(/\b(?:é\s+meu|e\s+meu|é\s+minha|e\s+minha)\s+([a-záéíóúâêîôûãõç]+)/i);
      if (relationMatch) {
        relation = relationMatch[1].replace(/[.,!?:;]+$/, '').trim();
      }

      // Extrair horário da reunião (ex: amanhã às 15h)
      const meetingTimeParsed = parseComprehensiveTime(raw);
      const meetingIso = meetingTimeParsed.iso || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

      // Calcular horário do lembrete "uma hora antes" (ou 30 min antes)
      let reminderIso: string;
      const meetingDateObj = new Date(meetingIso);
      if (raw.includes('30 min') || raw.includes('30 minutos')) {
        reminderIso = new Date(meetingDateObj.getTime() - 30 * 60 * 1000).toISOString();
      } else {
        // default 1 hora antes
        reminderIso = new Date(meetingDateObj.getTime() - 60 * 60 * 1000).toISOString();
      }

      // Step 1: calendar.create
      plan.steps.push({
        id: 'step_1',
        tool: 'calendar.create',
        arguments: {
          title: `Reunião com ${person}`,
          eventDate: meetingIso,
          participants: [person]
        },
        status: 'pending',
        description: `Criando o compromisso de reunião com ${person}...`
      });

      // Step 2: reminder.create (1 hora antes)
      plan.steps.push({
        id: 'step_2',
        tool: 'reminder.create',
        arguments: {
          content: `Reunião com ${person} em 1 hora`,
          reminderAt: reminderIso,
          subject: `Reunião com ${person}`
        },
        dependsOn: ['step_1'],
        status: 'pending',
        description: `Criando o lembrete para 1 hora antes da reunião...`
      });

      // Step 3: memory.search (verificar se contato já existe)
      plan.steps.push({
        id: 'step_3',
        tool: 'memory.search',
        arguments: {
          query: person
        },
        status: 'pending',
        description: `Buscando histórico do contato ${person}...`
      });

      // Step 4: memory.create ou memory.update (salvar relação)
      const existingPerson = existingMemories.find(m => normalize(m.subject) === normalize(person));
      if (existingPerson) {
        plan.steps.push({
          id: 'step_4',
          tool: 'memory.update',
          arguments: {
            id: existingPerson.id,
            subject: person,
            title: `${person} (${relation})`,
            content: `${person} é meu ${relation}`,
            type: 'person',
            category: 'contato',
            attributes: {
              ...existingPerson.attributes,
              role: relation,
              relationship: relation
            },
            relations: [
              ...(existingPerson.relations || []),
              { targetId: '', targetSubject: person, relationType: 'associated_with' }
            ]
          },
          dependsOn: ['step_3'],
          status: 'pending',
          description: `Atualizando relação de ${person} como ${relation}...`
        });
      } else {
        plan.steps.push({
          id: 'step_4',
          tool: 'memory.create',
          arguments: {
            subject: person,
            title: `${person} (${relation})`,
            content: `${person} é meu ${relation}`,
            type: 'person',
            category: 'contato',
            attributes: {
              role: relation,
              relationship: relation
            },
            relations: [
              { targetId: '', targetSubject: person, relationType: 'associated_with' }
            ]
          },
          dependsOn: ['step_3'],
          status: 'pending',
          description: `Salvando que ${person} é seu ${relation}...`
        });
      }

      return plan;
    }

    // =========================================================================
    // 2. COMPOSTO: BUSCAR MEMÓRIA + CRIAR LEMBRETE CONTEXTUALIZADO
    // Ex: "Qual é meu carro e me lembra amanhã de olhar o seguro."
    // =========================================================================
    const isSearchPlusReminder = (/\b(?:qual\s+[ée]\s+|onde\s+est[áa]\s+|cad[êe]\s+)/i.test(raw)) &&
      (/\b(?:e\s+me\s+lembra|me\s+lembra|lembrete|me\s+avisa)\b/i.test(raw));

    if (isSearchPlusReminder) {
      // Divide as partes
      const parts = raw.split(/\b(?:e\s+me\s+lembra|me\s+lembra|e\s+lembra|e\s+me\s+avisa)\b/i);
      const searchPart = parts[0].trim();
      const reminderPart = (parts[1] || '').trim();

      const searchSubject = extractSubject(searchPart) || 'carro';
      const reminderTime = parseComprehensiveTime(raw);
      const reminderContent = reminderPart.replace(/^(?:de\s+|para\s+|pra\s+)/i, '').trim() || `verificar ${searchSubject}`;

      // Step 1: memory.search
      plan.steps.push({
        id: 'step_1',
        tool: 'memory.search',
        arguments: {
          query: searchSubject
        },
        status: 'pending',
        description: `Consultando memória de ${searchSubject}...`
      });

      // Step 2: reminder.create (depende de step 1 para contextualizar se necessário)
      plan.steps.push({
        id: 'step_2',
        tool: 'reminder.create',
        arguments: {
          content: reminderContent,
          reminderAt: reminderTime.iso || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
          contextSubject: searchSubject
        },
        dependsOn: ['step_1'],
        status: 'pending',
        description: `Criando lembrete agendado...`
      });

      return plan;
    }

    // =========================================================================
    // 3. COMPOSTO: SALVAR/ATUALIZAR MEMÓRIA + CRIAR LEMBRETE
    // Ex: "Meu carro é um Civic. Me lembra amanhã às 9 de olhar o seguro."
    // =========================================================================
    const sentences = raw.split(/[.!?;\n]+/).map(s => s.trim()).filter(Boolean);
    if (sentences.length >= 2) {
      let hasMem = false;
      let hasRem = false;
      let memSentence = '';
      let remSentence = '';

      for (const sentence of sentences) {
        if (/\b(me lembra|me avisa|criar lembrete|lembrete)\b/i.test(sentence)) {
          hasRem = true;
          remSentence = sentence;
        } else if (/\b(meu|minha|o|a|guardei|coloquei|deixei|é um|é uma|esta em|tá em|fica)\b/i.test(sentence)) {
          hasMem = true;
          memSentence = sentence;
        }
      }

      if (hasMem && hasRem) {
        // Step 1: memory.create ou memory.update
        const parsedMem = parseStatementToMemory(memSentence);
        const existing = existingMemories.find(m => normalize(m.subject) === normalize(parsedMem.subject || '') && !isDistinctObject(m, parsedMem));

        if (existing) {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.update',
            arguments: {
              id: existing.id,
              ...parsedMem
            },
            status: 'pending',
            description: `Atualizando memória de ${parsedMem.subject}...`
          });
        } else {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.create',
            arguments: parsedMem,
            status: 'pending',
            description: `Salvando memória de ${parsedMem.subject}...`
          });
        }

        // Step 2: reminder.create
        const reminderTime = parseComprehensiveTime(remSentence);
        const reminderContent = remSentence
          .replace(/^(?:me\s+lembra|me\s+avisa|cria\s+um\s+lembrete)\s+/i, '')
          .replace(/^(?:amanhã|hoje|depois de amanhã|segunda|terça|quarta|quinta|sexta|sábado|domingo)\s+/i, '')
          .replace(/^(?:às\s+\d{1,2}(?::\d{2}|h)?|as\s+\d{1,2}(?::\d{2}|h)?)\s+/i, '')
          .replace(/^(?:de\s+|para\s+|pra\s+)/i, '')
          .trim() || 'Lembrete';

        plan.steps.push({
          id: 'step_2',
          tool: 'reminder.create',
          arguments: {
            content: reminderContent,
            reminderAt: reminderTime.iso || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
          },
          dependsOn: ['step_1'],
          status: 'pending',
          description: `Criando lembrete agendado...`
        });

        return plan;
      }
    }

    // =========================================================================
    // 4. PANORAMA COMPOSTO: "O que preciso resolver essa semana"
    // =========================================================================
    if (/\b(?:o\s+que\s+(?:eu\s+)?preciso\s+resolver|o\s+que\s+(?:eu\s+)?tenho\s+(?:para|pra)|minhas\s+pend[êe]ncias|resumo\s+da\s+semana|minha\s+semana)\b/i.test(q)) {
      plan.steps.push({
        id: 'step_1',
        tool: 'overview.get',
        arguments: {
          period: 'week'
        },
        status: 'pending',
        description: 'Buscando tarefas, compromissos e lembretes da semana...'
      });
      return plan;
    }

    // =========================================================================
    // 5. FERRAMENTAS DIRETAS (Single-tool)
    // =========================================================================
    const classified = classifyUserIntent(raw, userId, activeContext);

    switch (classified.type) {
      case 'time_query': {
        plan.steps.push({
          id: 'step_1',
          tool: 'time.get',
          arguments: {},
          status: 'pending',
          description: 'Consultando hora e data atual...'
        });
        break;
      }

      case 'calculator': {
        plan.steps.push({
          id: 'step_1',
          tool: 'calculator.calc',
          arguments: {
            expression: classified.expression || raw
          },
          status: 'pending',
          description: 'Calculando operação matemática...'
        });
        break;
      }

      case 'reminder_create': {
        plan.steps.push({
          id: 'step_1',
          tool: 'reminder.create',
          arguments: {
            content: classified.content,
            reminderAt: classified.reminderAt
          },
          status: 'pending',
          description: 'Criando lembrete agendado...'
        });
        break;
      }

      case 'reminder_cancel': {
        plan.steps.push({
          id: 'step_1',
          tool: 'reminder.cancel',
          arguments: {
            id: classified.targetId,
            content: classified.targetContent
          },
          requiresConfirmation: true,
          confirmationPrompt: `Você confirma o cancelamento do lembrete "${classified.targetContent || 'selecionado'}"?`,
          status: 'pending',
          description: 'Cancelando lembrete...'
        });
        break;
      }

      case 'item_query':
      case 'location_query':
      case 'category_query':
      case 'project_query':
      case 'reminder_query': {
        const queryTerm = (classified as any).targetSubject || (classified as any).targetLocation || (classified as any).targetCategory || (classified as any).projectTitle || '';
        plan.steps.push({
          id: 'step_1',
          tool: 'memory.search',
          arguments: {
            query: queryTerm
          },
          status: 'pending',
          description: `Buscando memórias sobre "${queryTerm}"...`
        });
        break;
      }

      case 'history_query': {
        plan.steps.push({
          id: 'step_1',
          tool: 'memory.search',
          arguments: {
            query: classified.targetSubject,
            isHistory: true
          },
          status: 'pending',
          description: `Buscando histórico anterior de "${classified.targetSubject}"...`
        });
        break;
      }

      case 'memory_delete': {
        plan.steps.push({
          id: 'step_1',
          tool: 'memory.delete',
          arguments: {
            id: classified.targetId || '',
            subject: classified.targetSubject || ''
          },
          requiresConfirmation: true,
          confirmationPrompt: `Você confirma a exclusão definitiva da memória sobre "${classified.targetSubject || 'este item'}"?`,
          status: 'pending',
          description: 'Excluindo memória...'
        });
        break;
      }

      case 'statement_save': {
        const parsed = classified.parsed;
        const existing = existingMemories.find(m => normalize(m.subject) === normalize(parsed.subject || '') && !isDistinctObject(m, parsed));
        if (existing) {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.update',
            arguments: {
              id: existing.id,
              ...parsed
            },
            status: 'pending',
            description: `Atualizando memória de ${parsed.subject}...`
          });
        } else {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.create',
            arguments: parsed,
            status: 'pending',
            description: `Salvando memória de ${parsed.subject}...`
          });
        }
        break;
      }

      case 'statement_update': {
        const parsed = classified.parsed;
        const existing = existingMemories.find(m => normalize(m.subject) === normalize(parsed.subject || ''));
        if (existing) {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.update',
            arguments: {
              id: existing.id,
              ...parsed
            },
            status: 'pending',
            description: `Atualizando localização de ${parsed.subject}...`
          });
        } else {
          plan.steps.push({
            id: 'step_1',
            tool: 'memory.create',
            arguments: parsed,
            status: 'pending',
            description: `Registrando memória de ${parsed.subject}...`
          });
        }
        break;
      }

      case 'tool_request': {
        plan.steps.push({
          id: 'step_1',
          tool: classified.toolCall.toolName,
          arguments: classified.toolCall.arguments,
          status: 'pending',
          description: `Executando ${classified.toolCall.toolName}...`
        });
        break;
      }

      case 'chat':
      default: {
        // Nenhuma ferramenta necessária: conversa direta
        break;
      }
    }

    return plan;
  }
}

export const globalAgentPlanner = new AgentPlanner();
