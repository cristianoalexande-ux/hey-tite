import { ToolDefinition, ToolCallRequest, ToolExecutionResult, PermissionLevel } from './types.js';
import { MemoryRepository } from './repository.js';

export interface StructuredToolResult {
  ok: boolean;
  tool: string;
  data?: any;
  error?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
}

export class ToolRegistry {
  private tools: Map<string, ToolDefinition> = new Map();

  constructor() {
    this.registerDefaultTools();
  }

  private registerDefaultTools() {
    // 1. memory.search
    this.register({
      name: 'memory.search',
      description: 'Busca memórias, objetos, documentos, senhas de wi-fi e anotações guardadas pelo usuário.',
      permissionLevel: 1,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Termo de busca' },
          category: { type: 'string', description: 'Categoria opcional' }
        },
        required: ['query']
      }
    });

    // 2. memory.create
    this.register({
      name: 'memory.create',
      description: 'Salva uma nova memória (objeto, documento, ideia, etc.) para o usuário.',
      permissionLevel: 3,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          subject: { type: 'string', description: 'Nome do objeto ou assunto' },
          location: { type: 'string', description: 'Onde foi guardado' },
          category: { type: 'string', description: 'Categoria' },
          type: { type: 'string', description: 'Tipo da entidade' }
        },
        required: ['subject']
      }
    });

    // 3. memory.update
    this.register({
      name: 'memory.update',
      description: 'Atualiza o local ou detalhes de uma memória existente.',
      permissionLevel: 3,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID da memória' },
          location: { type: 'string', description: 'Novo local' }
        },
        required: ['id']
      }
    });

    // 4. memory.delete
    this.register({
      name: 'memory.delete',
      description: 'Exclui permanentemente uma memória do usuário.',
      permissionLevel: 4,
      requiresConfirmation: true,
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID da memória a excluir' },
          subject: { type: 'string', description: 'Nome do item para confirmação' }
        },
        required: ['id']
      }
    });

    // 5. reminder.create
    this.register({
      name: 'reminder.create',
      description: 'Cria um novo lembrete com data e hora.',
      permissionLevel: 3,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          content: { type: 'string', description: 'Texto do lembrete' },
          reminderAt: { type: 'string', description: 'Data/hora ISO' }
        },
        required: ['content']
      }
    });

    // 6. reminder.cancel
    this.register({
      name: 'reminder.cancel',
      description: 'Cancela ou conclui um lembrete existente.',
      permissionLevel: 4,
      requiresConfirmation: true,
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID do lembrete' },
          content: { type: 'string', description: 'Conteúdo do lembrete para confirmação' }
        },
        required: ['id']
      }
    });

    // 7. time.get
    this.register({
      name: 'time.get',
      description: 'Retorna a data e hora atual do usuário no fuso de Brasília (ou local).',
      permissionLevel: 1,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {}
      }
    });

    // 8. calculator.calc
    this.register({
      name: 'calculator.calc',
      description: 'Executa cálculos matemáticos com segurança.',
      permissionLevel: 1,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          expression: { type: 'string', description: 'Expressão matemática segura (ex: 150 * 0.15)' }
        },
        required: ['expression']
      }
    });

    // 9. calendar.create
    this.register({
      name: 'calendar.create',
      description: 'Cria um evento ou compromisso na agenda do usuário.',
      permissionLevel: 3,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Título do compromisso ou reunião' },
          eventDate: { type: 'string', description: 'Data e hora do compromisso (ISO)' },
          location: { type: 'string', description: 'Local do compromisso' },
          participants: { type: 'array', items: { type: 'string' }, description: 'Participantes' }
        },
        required: ['title']
      }
    });

    // 10. overview.get
    this.register({
      name: 'overview.get',
      description: 'Consulta um panorama de pendências, lembretes, tarefas e eventos da semana.',
      permissionLevel: 1,
      requiresConfirmation: false,
      parameters: {
        type: 'object',
        properties: {
          period: { type: 'string', description: 'Período ("week", "today", "all")' }
        }
      }
    });
  }

  register(tool: ToolDefinition) {
    this.tools.set(tool.name, tool);
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * Normaliza expressões matemáticas em português natural
   */
  private normalizeMathExpression(raw: string): string {
    let expr = String(raw || '').trim().toLowerCase();
    // Remove palavras de pergunta
    expr = expr.replace(/^(?:quanto\s+[ée]\s+|calcula\s+|calcule\s+|qual\s+o\s+resultado\s+de\s+|resultado\s+de\s+)/i, '');
    expr = expr.replace(/\?+$/, '').trim();

    // Tratamento de porcentagens: "20% de 500" -> "(20 / 100) * 500"
    expr = expr.replace(/(\d+(?:\.\d+)?)\s*%\s*(?:de|dos|da|das)?\s*(\d+(?:\.\d+)?)/g, '($1 / 100) * $2');

    // Operadores em português
    expr = expr
      .replace(/\bvezes\b/g, '*')
      .replace(/\bx\b/g, '*')
      .replace(/\bmultiplicado por\b/g, '*')
      .replace(/\bdividido por\b/g, '/')
      .replace(/\bdividido\b/g, '/')
      .replace(/\bsobre\b/g, '/')
      .replace(/\bmais\b/g, '+')
      .replace(/\bmenos\b/g, '-')
      .replace(/\belevado a\b/g, '**')
      .replace(/\belevado ao quadrado\b/g, '** 2')
      .replace(/\belevado ao cubo\b/g, '** 3')
      .replace(/,/g, '.');

    return expr.trim();
  }

  /**
   * Executa ferramenta validando permissões e parâmetros estruturados
   */
  async execute(
    userId: string,
    call: ToolCallRequest,
    repository: MemoryRepository,
    isConfirmed = false
  ): Promise<ToolExecutionResult> {
    const tool = this.tools.get(call.toolName);
    if (!tool) {
      return { success: false, error: `Ferramenta não encontrada: ${call.toolName}` };
    }

    // Se exige confirmação prévia e o usuário ainda não confirmou
    if (tool.requiresConfirmation && !isConfirmed) {
      return {
        success: false,
        requiresConfirmation: true,
        confirmationPrompt: `Você confirma a exclusão de "${call.arguments.subject || call.arguments.content || 'este item'}"?`
      };
    }

    try {
      switch (call.toolName) {
        case 'time.get': {
          const now = new Date();
          const formattedDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'America/Sao_Paulo' }).format(now);
          const formattedTime = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(now);
          const formatted = `${formattedTime} de ${formattedDate}`;
          return {
            success: true,
            data: {
              iso: now.toISOString(),
              time: formattedTime,
              date: formattedDate,
              formatted
            }
          };
        }

        case 'calculator.calc': {
          const rawExpr = String(call.arguments.expression || '').trim();
          const expr = this.normalizeMathExpression(rawExpr);
          if (!/^[0-9+\-*/().\s^%*]+$/.test(expr)) {
            return { success: false, error: 'Expressão matemática inválida ou insegura.' };
          }
          // Avaliação segura por Function pura
          const result = Function(`'use strict'; return (${expr})`)();
          if (typeof result !== 'number' || isNaN(result) || !isFinite(result)) {
            return { success: false, error: 'Não foi possível calcular o resultado numérico.' };
          }
          return { success: true, data: { expression: expr, rawExpression: rawExpr, result } };
        }

        case 'memory.search': {
          const list = await repository.list(userId);
          const q = String(call.arguments.query || '').toLowerCase().trim();
          const category = call.arguments.category ? String(call.arguments.category).toLowerCase().trim() : undefined;
          
          let filtered = list;
          if (category) {
            filtered = filtered.filter(m => m.category?.toLowerCase() === category || m.type?.toLowerCase() === category);
          }
          if (q) {
            filtered = filtered.filter(m => 
              m.subject.toLowerCase().includes(q) || 
              (m.location && m.location.toLowerCase().includes(q)) ||
              (m.content && m.content.toLowerCase().includes(q)) ||
              (m.aliases && m.aliases.some(a => a.toLowerCase().includes(q))) ||
              (m.entities && m.entities.some(e => e.toLowerCase().includes(q)))
            );
          }
          return { success: true, data: filtered };
        }

        case 'memory.create': {
          const created = await repository.create(userId, call.arguments);
          return { success: true, data: created };
        }

        case 'memory.update': {
          const updated = await repository.update(userId, call.arguments.id, call.arguments);
          return { success: !!updated, data: updated };
        }

        case 'memory.delete': {
          const ok = await repository.delete(userId, call.arguments.id);
          return { success: ok, data: { deletedId: call.arguments.id } };
        }

        case 'reminder.create': {
          const content = call.arguments.content || call.arguments.subject || 'Lembrete';
          const rem = await repository.create(userId, {
            subject: content,
            title: content,
            content: content,
            type: 'reminder',
            category: 'agenda',
            reminder_at: call.arguments.reminderAt || call.arguments.reminder_at || null
          });
          return { success: true, data: rem };
        }

        case 'reminder.cancel': {
          const id = call.arguments.id;
          if (id) {
            const ok = await repository.delete(userId, id);
            return { success: ok, data: { cancelledId: id } };
          }
          const list = await repository.list(userId);
          const target = String(call.arguments.content || '').toLowerCase();
          const match = list.find(m => (m.type === 'reminder' || m.reminder_at) && (m.content.toLowerCase().includes(target) || m.subject.toLowerCase().includes(target)));
          if (match) {
            const ok = await repository.delete(userId, match.id);
            return { success: ok, data: { cancelledId: match.id, subject: match.subject } };
          }
          return { success: false, error: 'Lembrete não encontrado para cancelamento.' };
        }

        case 'calendar.create': {
          const title = call.arguments.title || call.arguments.subject || 'Compromisso';
          const eventDate = call.arguments.eventDate || call.arguments.reminderAt || call.arguments.reminder_at || null;
          const created = await repository.create(userId, {
            subject: title,
            title,
            content: title,
            type: 'event',
            category: 'agenda',
            location: call.arguments.location || null,
            reminder_at: eventDate,
            attributes: {
              event_date: eventDate,
              location: call.arguments.location || null,
              participants: call.arguments.participants || []
            }
          });
          return { success: true, data: created };
        }

        case 'overview.get': {
          const list = await repository.list(userId);
          const reminders = list.filter(m => m.type === 'reminder' || (m.reminder_at && m.type !== 'event'));
          const events = list.filter(m => m.type === 'event' || m.category === 'agenda');
          const tasks = list.filter(m => m.type === 'project' || m.type === 'idea');
          return {
            success: true,
            data: {
              total: list.length,
              reminders,
              events,
              tasks,
              summary: `Você tem ${reminders.length} lembrete(s), ${events.length} compromisso(s) e ${tasks.length} pendência(s).`
            }
          };
        }

        default:
          return { success: false, error: 'Execução de ferramenta não implementada.' };
      }
    } catch (err: any) {
      return { success: false, error: err.message || 'Falha ao executar ferramenta.' };
    }
  }

  /**
   * Executa uma ferramenta baseada em intenção estruturada e argumentos
   */
  async executeToolIntent(
    userId: string,
    intent: string,
    args: Record<string, any>,
    repository: MemoryRepository,
    isConfirmed = false
  ): Promise<StructuredToolResult> {
    let toolName = args.toolName;
    if (!toolName) {
      const upper = String(intent || '').toUpperCase();
      switch (upper) {
        case 'TIME':
        case 'TIME.GET':
          toolName = 'time.get';
          break;
        case 'CALCULATOR':
        case 'CALCULATOR.CALC':
          toolName = 'calculator.calc';
          break;
        case 'MEMORY_SEARCH':
        case 'MEMORY.SEARCH':
          toolName = 'memory.search';
          break;
        case 'MEMORY_CREATE':
        case 'MEMORY.CREATE':
          toolName = 'memory.create';
          break;
        case 'MEMORY_UPDATE':
        case 'MEMORY.UPDATE':
          toolName = 'memory.update';
          break;
        case 'MEMORY_DELETE':
        case 'MEMORY.DELETE':
          toolName = 'memory.delete';
          break;
        case 'REMINDER_CREATE':
        case 'REMINDER.CREATE':
          toolName = 'reminder.create';
          break;
        case 'REMINDER_CANCEL':
        case 'REMINDER.CANCEL':
          toolName = 'reminder.cancel';
          break;
        default:
          toolName = intent.includes('.') ? intent : `tool.${intent.toLowerCase()}`;
      }
    }

    const execResult = await this.execute(userId, { toolName, arguments: args }, repository, isConfirmed);

    if (execResult.requiresConfirmation) {
      return {
        ok: false,
        tool: toolName,
        requiresConfirmation: true,
        confirmationPrompt: execResult.confirmationPrompt,
        error: 'Esta ação requer confirmação do usuário.'
      };
    }

    if (!execResult.success) {
      return {
        ok: false,
        tool: toolName,
        error: execResult.error || 'Falha ao executar ferramenta.'
      };
    }

    return {
      ok: true,
      tool: toolName,
      data: execResult.data
    };
  }
}

export const globalToolRegistry = new ToolRegistry();

