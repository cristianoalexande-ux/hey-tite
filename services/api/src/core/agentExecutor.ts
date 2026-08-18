import { ExecutionPlan, PlanStep, StepStatus, PlanStatus } from './agentPlanner.js';
import { MemoryRepository } from './repository.js';
import { ToolRegistry } from './toolRegistry.js';
import { ContextEngine } from './contextEngine.js';
import { CoreMemory } from './types.js';

export interface ExecutionContext {
  userId: string;
  planId: string;
  stepResults: Map<string, any>;
  entities: Map<string, any>;
  variables: Record<string, any>;
  startedAt: number;
}

export interface ExecutionReport {
  plan: ExecutionPlan;
  context: ExecutionContext;
  executedSteps: PlanStep[];
  failedSteps: PlanStep[];
  skippedSteps: PlanStep[];
  waitingStep?: PlanStep;
}

export class AgentExecutor {
  /**
   * Executa um plano de etapas sequenciais com resolução de dependências e isolamento de falhas
   */
  async executePlan(
    plan: ExecutionPlan,
    repository: MemoryRepository,
    toolRegistry: ToolRegistry,
    contextEngine: ContextEngine,
    isConfirmed = false
  ): Promise<ExecutionReport> {
    const startTime = Date.now();
    plan.status = 'running';
    plan.updatedAt = new Date().toISOString();

    const context: ExecutionContext = {
      userId: plan.userId,
      planId: plan.id,
      stepResults: new Map<string, any>(),
      entities: new Map<string, any>(),
      variables: { ...plan.contextData },
      startedAt: startTime
    };

    const executedSteps: PlanStep[] = [];
    const failedSteps: PlanStep[] = [];
    const skippedSteps: PlanStep[] = [];
    let waitingStep: PlanStep | undefined;

    // Se o plano não possui etapas (ex: conversa pura / CHAT)
    if (!plan.steps || plan.steps.length === 0) {
      plan.status = 'completed';
      plan.durationMs = Date.now() - startTime;
      return {
        plan,
        context,
        executedSteps,
        failedSteps,
        skippedSteps
      };
    }

    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];

      // 1. Verificar dependências
      if (step.dependsOn && step.dependsOn.length > 0) {
        let hasFailedDependency = false;
        for (const depId of step.dependsOn) {
          const depStep = plan.steps.find(s => s.id === depId);
          if (depStep && depStep.status === 'failed') {
            hasFailedDependency = true;
            break;
          }
        }

        if (hasFailedDependency) {
          step.status = 'skipped';
          step.error = 'Etapa cancelada pois uma etapa anterior da qual ela depende falhou.';
          skippedSteps.push(step);
          continue;
        }

        // Injetar contexto de etapas anteriores nos argumentos do step
        for (const depId of step.dependsOn) {
          const prevResult = context.stepResults.get(depId);
          if (prevResult) {
            // Se o resultado anterior for uma lista de memórias (ex: memory.search de carro)
            if (Array.isArray(prevResult) && prevResult.length > 0) {
              const topMem = prevResult[0] as CoreMemory;
              if (step.tool === 'reminder.create' && step.arguments.contextSubject) {
                // Enriquecer conteúdo do lembrete com a entidade encontrada
                if (topMem.subject && !step.arguments.content.includes(topMem.subject)) {
                  step.arguments.content = `${step.arguments.content} (${topMem.subject})`;
                }
              }
              if (step.tool === 'memory.update' && !step.arguments.id) {
                step.arguments.id = topMem.id;
              }
            } else if (typeof prevResult === 'object' && prevResult.id) {
              // Se foi criação/atualização de entidade (ex: João ou Civic)
              if (step.tool === 'memory.update' && !step.arguments.id) {
                step.arguments.id = prevResult.id;
              }
            }
          }
        }
      }

      // 2. Checar se a etapa exige confirmação explícita do usuário
      if (step.requiresConfirmation && !isConfirmed) {
        step.status = 'waiting_confirmation';
        plan.status = 'waiting_confirmation';
        waitingStep = step;

        contextEngine.setPendingConfirmation(plan.userId, {
          action: step.tool === 'memory.delete' ? 'delete_memory' : 'cancel_reminder',
          payload: step.arguments,
          prompt: step.confirmationPrompt || 'Você confirma esta ação?'
        });

        break;
      }

      // 3. Execução da Ferramenta
      step.status = 'running';
      try {
        const execResult = await toolRegistry.execute(
          plan.userId,
          { toolName: step.tool, arguments: step.arguments },
          repository,
          isConfirmed
        );

        if (execResult.requiresConfirmation && !isConfirmed) {
          step.status = 'waiting_confirmation';
          step.requiresConfirmation = true;
          step.confirmationPrompt = execResult.confirmationPrompt;
          plan.status = 'waiting_confirmation';
          waitingStep = step;

          contextEngine.setPendingConfirmation(plan.userId, {
            action: step.tool === 'memory.delete' ? 'delete_memory' : 'cancel_reminder',
            payload: step.arguments,
            prompt: execResult.confirmationPrompt || 'Você confirma esta ação?'
          });

          break;
        }

        if (execResult.success) {
          step.status = 'completed';
          step.result = execResult.data;
          context.stepResults.set(step.id, execResult.data);
          executedSteps.push(step);

          // Salva entidade em contexto
          if (execResult.data && typeof execResult.data === 'object') {
            if (execResult.data.subject) {
              context.entities.set(execResult.data.subject, execResult.data);
            }
            if (execResult.data.title) {
              context.entities.set(execResult.data.title, execResult.data);
            }
          }
        } else {
          step.status = 'failed';
          step.error = execResult.error || 'Falha ao executar ferramenta.';
          failedSteps.push(step);
        }
      } catch (err: any) {
        step.status = 'failed';
        step.error = err.message || 'Erro inesperado durante a execução da etapa.';
        failedSteps.push(step);
      }
    }

    // 4. Determinar Status Final do Plano
    if (plan.status !== 'waiting_confirmation') {
      if (failedSteps.length === 0 && skippedSteps.length === 0) {
        plan.status = 'completed';
      } else if (executedSteps.length > 0 && (failedSteps.length > 0 || skippedSteps.length > 0)) {
        plan.status = 'partial';
      } else {
        plan.status = 'failed';
        plan.failureReason = failedSteps.map(s => `${s.tool}: ${s.error}`).join(' | ');
      }
    }

    plan.durationMs = Date.now() - startTime;
    plan.updatedAt = new Date().toISOString();

    return {
      plan,
      context,
      executedSteps,
      failedSteps,
      skippedSteps,
      waitingStep
    };
  }
}

export const globalAgentExecutor = new AgentExecutor();
