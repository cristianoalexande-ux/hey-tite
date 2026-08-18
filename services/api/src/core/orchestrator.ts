import { OrchestrationResult, CoreMemory, UserPreferences } from './types.js';
import { classifyUserIntent } from './intentEngine.js';
import { ContextEngine, globalContextEngine } from './contextEngine.js';
import { searchMemories, splitCompoundStatements } from './memoryEngine.js';
import { queryGraph } from './graphEngine.js';
import { MemoryRepository, LocalMemoryRepository } from './repository.js';
import {
  buildDirectItemAnswer,
  buildDisambiguationAnswer,
  buildHistoryAnswer,
  buildLocationAnswer,
  buildCategoryAnswer,
  buildGraphAnswer,
  cleanHumanSubject,
  possessiveFor
} from './responseEngine.js';
import { AIProvider, GeminiAIProvider } from './aiProvider.js';
import { normalize, isDistinctObject } from './entityEngine.js';
import { PersonalityEngine, globalPersonalityEngine, DEFAULT_USER_PREFERENCES } from './personalityEngine.js';
import { VoiceEngine } from './voiceEngine.js';
import { ToolRegistry, globalToolRegistry } from './toolRegistry.js';

export class TitiCoreOrchestrator {
  private repository: MemoryRepository;
  private contextEngine: ContextEngine;
  private aiProvider: AIProvider;
  private personalityEngine: PersonalityEngine;
  private voiceEngine: VoiceEngine;
  private toolRegistry: ToolRegistry;

  constructor(
    repository?: MemoryRepository,
    contextEngine?: ContextEngine,
    aiProvider?: AIProvider,
    personalityEngine?: PersonalityEngine,
    voiceEngine?: VoiceEngine,
    toolRegistry?: ToolRegistry
  ) {
    this.repository = repository || new LocalMemoryRepository();
    this.contextEngine = contextEngine || globalContextEngine;
    this.aiProvider = aiProvider || new GeminiAIProvider();
    this.personalityEngine = personalityEngine || globalPersonalityEngine;
    this.voiceEngine = voiceEngine || new VoiceEngine();
    this.toolRegistry = toolRegistry || globalToolRegistry;
  }

  async processMessage(userId: string, message: string, source: 'voice' | 'chat' = 'chat'): Promise<OrchestrationResult> {
    const raw = message.trim();
    if (!raw) {
      return {
        answer: 'Pode falar, tô te ouvindo!',
        soundCue: 'none',
        intent: 'chat',
        memories: []
      };
    }

    const allMemories = await this.repository.list(userId);
    const userPrefs = await this.repository.getPreferences(userId);

    // 0. Check pending confirmation
    const pendingConf = this.contextEngine.getPendingConfirmation(userId);
    if (pendingConf) {
      const isConfirmed = /\b(sim|confirmo|pode|claro|com certeza|deleta|apaga)\b/i.test(normalize(raw));
      this.contextEngine.clearPendingConfirmation(userId);

      if (isConfirmed) {
        if (pendingConf.action === 'delete_memory' && pendingConf.payload?.id) {
          await this.repository.delete(userId, pendingConf.payload.id);
          return {
            answer: 'Item excluído com sucesso.',
            soundCue: 'double_beep',
            intent: 'confirm_delete',
            memories: []
          };
        }
      } else {
        return {
          answer: 'Cancelado. Mantive tudo como estava.',
          soundCue: 'none',
          intent: 'cancel_action',
          memories: []
        };
      }
    }

    // 1. Check for compound sentences (e.g. "Guardei o passaporte no cofre e o cartão na gaveta")
    const compoundParts = splitCompoundStatements(raw);
    if (compoundParts.length > 1) {
      const savedList: CoreMemory[] = [];
      for (const part of compoundParts) {
        const intent = classifyUserIntent(part, userId, this.contextEngine);
        if (intent.type === 'statement_save' || intent.type === 'statement_update') {
          const parsed = intent.parsed;
          const same = allMemories.filter(m => normalize(m.subject) === normalize(parsed.subject || '') && !isDistinctObject(m, parsed));
          let mem: CoreMemory;
          if (same.length > 0) {
            mem = (await this.repository.update(userId, same[0].id, { ...parsed, source })) || same[0];
          } else {
            mem = await this.repository.create(userId, { ...parsed, source });
          }
          savedList.push(mem);
        }
      }

      this.contextEngine.recordTurn(userId, {
        id: Date.now().toString(),
        role: 'user',
        text: raw,
        timestamp: new Date().toISOString(),
        action: 'save',
        sound_cue: 'beep'
      });

      return {
        answer: '',
        soundCue: 'beep',
        intent: 'compound_save',
        memories: savedList,
        saved: true
      };
    }

    // 2. Classify intent with context awareness
    const intent = classifyUserIntent(raw, userId, this.contextEngine);

    // ACTION: STATEMENT SAVE
    if (intent.type === 'statement_save') {
      const parsed = intent.parsed;
      const same = allMemories.filter(m => normalize(m.subject) === normalize(parsed.subject || '') && !isDistinctObject(m, parsed));

      let saved: CoreMemory;
      let isUpdate = false;

      if (same.length > 0) {
        saved = (await this.repository.update(userId, same[0].id, { ...parsed, source })) || same[0];
        isUpdate = true;
      } else {
        saved = await this.repository.create(userId, { ...parsed, source });
      }

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: saved.subject,
          location: saved.location || undefined,
          action: isUpdate ? 'update' : 'save',
          sound_cue: isUpdate ? 'double_beep' : 'beep'
        },
        saved
      );

      const confText = this.personalityEngine.composeSaveConfirmation(saved.subject, isUpdate, userPrefs || undefined);

      return {
        answer: confText,
        soundCue: isUpdate ? 'double_beep' : 'beep',
        intent: isUpdate ? 'update' : 'save',
        memories: [saved],
        saved: !isUpdate,
        updated: isUpdate
      };
    }

    // ACTION: STATEMENT UPDATE / CORRECTION
    if (intent.type === 'statement_update') {
      const parsed = intent.parsed;
      const same = allMemories.filter(m => normalize(m.subject) === normalize(parsed.subject || '') && !isDistinctObject(m, parsed));

      let updatedMem: CoreMemory;
      if (same.length > 0) {
        updatedMem = (await this.repository.update(userId, same[0].id, { ...parsed, source })) || same[0];
      } else {
        updatedMem = await this.repository.create(userId, { ...parsed, source });
      }

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: updatedMem.subject,
          location: updatedMem.location || undefined,
          action: 'update',
          sound_cue: 'double_beep'
        },
        updatedMem
      );

      const confText = this.personalityEngine.composeSaveConfirmation(updatedMem.subject, true, userPrefs || undefined);

      return {
        answer: confText,
        soundCue: 'double_beep',
        intent: 'update',
        memories: [updatedMem],
        updated: true
      };
    }

    // ACTION: PREFERENCE SAVE
    if (intent.type === 'preference_save') {
      const created = await this.repository.create(userId, {
        subject: 'Preferência do Usuário',
        title: intent.preferenceValue.slice(0, 50),
        content: intent.preferenceValue,
        type: 'preference',
        category: 'preferencia',
        source
      });

      return {
        answer: 'Entendido. Guardei sua preferência.',
        soundCue: 'beep',
        intent: 'preference_save',
        memories: [created],
        saved: true
      };
    }

    // ACTION: IDEA CREATE (TITI INBOX)
    if (intent.type === 'idea_create') {
      const created = await this.repository.create(userId, {
        subject: intent.title,
        title: intent.title,
        content: intent.content,
        type: 'idea',
        category: 'ideia',
        source
      });

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: created.subject,
          action: 'save',
          sound_cue: 'beep'
        },
        created
      );

      const answer = `💡 Ideia anotada no seu Inbox: "${intent.title}".`;
      return {
        answer,
        soundCue: 'beep',
        intent: 'idea_create',
        memories: [created],
        saved: true
      };
    }

    // ACTION: REMINDER CREATE
    if (intent.type === 'reminder_create') {
      const created = await this.repository.create(userId, {
        subject: intent.content,
        title: intent.content,
        content: intent.content,
        type: 'reminder',
        category: 'agenda',
        reminder_at: intent.reminderAt,
        source
      });

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          action: 'reminder',
          sound_cue: 'reminder_chime'
        },
        created
      );

      const when = intent.reminderAt
        ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(intent.reminderAt))
        : null;

      const answer = this.personalityEngine.composeReminderConfirmation(intent.content, when, userPrefs);
      return {
        answer,
        soundCue: 'reminder_chime',
        intent: 'reminder_create',
        memories: [created],
        reminder_at: intent.reminderAt
      };
    }

    // ACTION: REMINDER QUERY
    if (intent.type === 'reminder_query') {
      const reminders = allMemories.filter(m => m.type === 'reminder' || !!m.reminder_at);
      let answer = '';
      if (!reminders.length) {
        answer = 'Você não tem nenhum lembrete pendente por enquanto.';
      } else {
        const items = reminders.map(r => `• ${r.content || r.title}`);
        answer = `Seus lembretes:\n${items.join('\n')}`;
      }
      return {
        answer,
        soundCue: 'none',
        intent: 'reminder_query',
        memories: reminders
      };
    }

    // ACTION: GRAPH QUERY ("O que você sabe sobre meu carro?")
    if (intent.type === 'graph_query') {
      const related = queryGraph(intent.rootEntity, allMemories);
      const answer = buildGraphAnswer(intent.rootEntity, related);

      this.contextEngine.recordTurn(userId, {
        id: Date.now().toString(),
        role: 'user',
        text: raw,
        timestamp: new Date().toISOString(),
        subject: intent.rootEntity,
        intent: 'graph_query'
      });

      return {
        answer,
        soundCue: 'none',
        intent: 'graph_query',
        memories: related
      };
    }

    // ACTION: HISTORY QUERY ("Onde estava antes?", "E antes?")
    if (intent.type === 'history_query') {
      const searchResult = searchMemories(intent.targetSubject, allMemories);
      const top = searchResult.topMatch || searchResult.candidates[0];

      let answer = '';
      if (!top) {
        answer = 'Não encontrei histórico anterior dessa memória.';
      } else {
        answer = buildHistoryAnswer(top);
      }

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: top?.subject || intent.targetSubject,
          intent: 'history_query'
        },
        top
      );

      return {
        answer,
        soundCue: 'none',
        intent: 'history_query',
        memories: top ? [top] : []
      };
    }

    // ACTION: LOCATION QUERY ("O que tem na garagem?")
    if (intent.type === 'location_query') {
      const locNorm = normalize(intent.targetLocation);
      const matched = allMemories.filter(m => m.location && normalize(m.location).includes(locNorm));
      const answer = buildLocationAnswer(intent.targetLocation, matched);

      this.contextEngine.recordTurn(userId, {
        id: Date.now().toString(),
        role: 'user',
        text: raw,
        timestamp: new Date().toISOString(),
        location: intent.targetLocation,
        intent: 'location_query'
      });

      return {
        answer,
        soundCue: 'none',
        intent: 'location_query',
        memories: matched
      };
    }

    // ACTION: CATEGORY QUERY ("Onde estão meus documentos?")
    if (intent.type === 'category_query') {
      const cat = intent.targetCategory;
      const matched = allMemories.filter(m => m.category === cat);
      const answer = buildCategoryAnswer(cat, matched);

      return {
        answer,
        soundCue: 'none',
        intent: 'category_query',
        memories: matched
      };
    }

    // ACTION: ITEM QUERY ("Cadê minha chave?", "Cadê meu tênis?", "Onde tá a CNH?")
    if (intent.type === 'item_query') {
      const searchResult = searchMemories(intent.targetSubject, allMemories);

      // If AI is available, try generative phrasing with ground truth memories and personality
      if (this.aiProvider.isAvailable() && allMemories.length > 0) {
        const aiAnswer = await this.aiProvider.generateNaturalResponse(raw, allMemories, userPrefs);
        if (aiAnswer) {
          const matchedMem = searchResult.topMatch;
          this.contextEngine.recordTurn(
            userId,
            {
              id: Date.now().toString(),
              role: 'user',
              text: raw,
              timestamp: new Date().toISOString(),
              subject: matchedMem?.subject || intent.targetSubject,
              intent: 'item_query'
            },
            matchedMem
          );
          return {
            answer: aiAnswer,
            soundCue: 'none',
            intent: 'item_query',
            memories: matchedMem ? [matchedMem] : allMemories
          };
        }
      }

      // Disambiguation needed
      if (searchResult.isDisambiguationNeeded && searchResult.disambiguationOptions.length > 1) {
        const answer = buildDisambiguationAnswer(searchResult.disambiguationOptions);
        this.contextEngine.recordTurn(userId, {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: intent.targetSubject,
          intent: 'clarify'
        });

        return {
          answer,
          soundCue: 'none',
          intent: 'clarify',
          memories: searchResult.candidates,
          clarify: true,
          options: searchResult.disambiguationOptions
        };
      }

      // No match found - never invent
      if (!searchResult.topMatch) {
        const subj = cleanHumanSubject(intent.targetSubject);
        const answer = this.personalityEngine.composeNotFoundAnswer(subj, userPrefs);
        return {
          answer,
          soundCue: 'none',
          intent: 'item_query',
          memories: []
        };
      }

      const match = searchResult.topMatch;
      const answer = buildDirectItemAnswer(match, raw);

      this.contextEngine.recordTurn(
        userId,
        {
          id: Date.now().toString(),
          role: 'user',
          text: raw,
          timestamp: new Date().toISOString(),
          subject: match.subject,
          location: match.location || undefined,
          intent: 'item_query'
        },
        match
      );

      return {
        answer,
        soundCue: 'none',
        intent: 'item_query',
        memories: [match]
      };
    }

    // ACTION: GENERAL CHAT
    if (this.aiProvider.isAvailable()) {
      const aiReply = await this.aiProvider.generateNaturalResponse(raw, allMemories, userPrefs);
      if (aiReply) {
        return {
          answer: aiReply,
          soundCue: 'none',
          intent: 'chat',
          memories: []
        };
      }
    }

    const normQ = normalize(raw);
    let chatReply = 'Posso guardar onde você deixou seus objetos, documentos, pets e lembretes. O que você precisa hoje?';
    if (/\b(oi|ola|olá|bom dia|boa tarde|boa noite|fala titi|e ai|e aí)\b/.test(normQ)) {
      const hour = new Date().getHours();
      const tod = hour < 12 ? 'manha' : hour < 18 ? 'tarde' : 'noite';
      chatReply = this.personalityEngine.composeGreeting(tod, userPrefs);
    } else if (/\b(obrigado|obrigada|valeu|brigadão|show|perfeito|valeu titi)\b/.test(normQ)) {
      chatReply = this.personalityEngine.composeThanksResponse(userPrefs);
    }

    return {
      answer: chatReply,
      soundCue: 'none',
      intent: 'chat',
      memories: []
    };
  }
}
