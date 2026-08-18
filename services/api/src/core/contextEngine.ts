import { ConversationTurn, ConversationState, CoreMemory } from './types.js';
import { normalize, extractEntitiesAndAttributes } from './entityEngine.js';

export class ContextEngine {
  private states: Map<string, ConversationState> = new Map();

  getContext(userId: string): ConversationState {
    let state = this.states.get(userId);
    if (!state) {
      state = {
        activeSubject: null,
        activeEntity: null,
        activeLocation: null,
        activeCategory: null,
        activeProject: null,
        activePerson: null,
        lastCitedMemory: null,
        pendingQuestion: null,
        pendingConfirmation: null,
        recentTurns: []
      };
      this.states.set(userId, state);
    }
    return state;
  }

  recordTurn(userId: string, turn: ConversationTurn, memory?: CoreMemory | null) {
    const state = this.getContext(userId);
    state.recentTurns.push(turn);
    if (state.recentTurns.length > 25) {
      state.recentTurns.shift();
    }
    if (turn.subject) {
      state.activeSubject = turn.subject;
      state.activeEntity = turn.subject;
    }
    if (turn.location) {
      state.activeLocation = turn.location;
    }
    if (memory) {
      state.lastCitedMemory = memory;
      if (memory.category) state.activeCategory = memory.category;
      if (memory.attributes?.project_id) state.activeProject = memory.attributes.project_id;
    }
  }

  setPendingConfirmation(userId: string, confirmation: { action: string; payload: any; prompt: string } | null) {
    const state = this.getContext(userId);
    state.pendingConfirmation = confirmation;
  }

  getPendingConfirmation(userId: string) {
    const state = this.getContext(userId);
    return state.pendingConfirmation;
  }

  clearPendingConfirmation(userId: string) {
    const state = this.getContext(userId);
    state.pendingConfirmation = null;
  }

  resolveFollowUpSubject(userId: string, currentQuery: string): { subject: string; isFollowUp: boolean } {
    const state = this.getContext(userId);
    const qNorm = normalize(currentQuery);

    // 1. Follow-up "e antes?", "onde ficava mesmo?", "e a localização antiga?"
    if (/\b(e antes|onde ficava mesmo|ficava antes|estava antes|onde estava antes|localizacao antiga|lugar anterior)\b/.test(qNorm) && state.activeSubject) {
      return { subject: state.activeSubject, isFollowUp: true };
    }

    // 2. Follow-up "e a outra?", "e o outro?"
    if (/\b(e a outra|e o outro|e o segundo|e a segunda)\b/.test(qNorm) && state.activeSubject) {
      return { subject: `${state.activeSubject} reserva`, isFollowUp: true };
    }

    // 3. Follow-up "e a do carro?", "e a de casa?", "e o do trabalho?", "e a reserva?"
    const followUpMatch = qNorm.match(/^(?:e\s+(?:a|o|as|os|aquela|aquele|meu|minha|meus|minhas))\s+([a-z0-9\s]+?)(?:\?|$)/i);
    if (followUpMatch && state.activeSubject) {
      const modifier = followUpMatch[1].trim();
      const baseSubj = state.activeSubject.toLowerCase();

      if (modifier.includes(baseSubj)) {
        return { subject: modifier, isFollowUp: true };
      }

      const combined = `${baseSubj} ${modifier}`.replace(/\s+/g, ' ').trim();
      return { subject: combined, isFollowUp: true };
    }

    // 4. "aquela que eu falei", "aquele que guardei"
    if (/\b(aquela que eu falei|aquele que eu falei|o que eu disse|o que guardei)\b/.test(qNorm) && state.activeSubject) {
      return { subject: state.activeSubject, isFollowUp: true };
    }

    // 5. Opção direta de desambiguação ("O Adidas", "O Nike", "A preta", "O azul")
    const optionMatch = qNorm.match(/^(?:o|a|os|as|meu|minha|aquele|aquela)?\s*([a-z0-9\s]{2,30})$/i);
    if (optionMatch && state.activeSubject && state.recentTurns.length > 0) {
      const lastTurn = state.recentTurns[state.recentTurns.length - 1];
      if (lastTurn.intent === 'clarify' || lastTurn.intent === 'item_query') {
        const choice = optionMatch[1].trim();
        if (choice && !choice.includes(' ') && state.activeSubject) {
          return { subject: `${state.activeSubject} ${choice}`.trim(), isFollowUp: true };
        }
      }
    }

    const extracted = extractEntitiesAndAttributes(currentQuery);
    return { subject: extracted.subject, isFollowUp: false };
  }

  clear(userId: string) {
    this.states.delete(userId);
  }
}

export const globalContextEngine = new ContextEngine();
