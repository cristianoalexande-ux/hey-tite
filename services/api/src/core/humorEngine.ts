import { UserPreferences, CoreMemory } from './types.js';

export type HumorContext = 'serious' | 'casual' | 'playful' | 'frustrated' | 'urgent' | 'factual';

export interface HumorDecision {
  allowHumor: boolean;
  intensity: 'none' | 'light' | 'witty' | 'playful';
  rationale: string;
}

export class HumorEngine {
  private recentHumorTimestamps: number[] = [];

  /**
   * Avalia contextualmente se é adequado fazer humor e em qual nível
   */
  evaluateHumor(
    input: string,
    intentType: string,
    topic: string | undefined,
    prefs: UserPreferences,
    contextSummary?: { lastQueryWasSame?: boolean; isRepetitiveMistake?: boolean }
  ): HumorDecision {
    const mode = prefs.mode || 'casa';
    const baseHumor = prefs.humor ?? 1;

    // 1. Regra de ouro: Situações sérias, médicas, financeiras críticas, documentos perdidos ou urgentes -> SEM HUMOR
    const seriousKeywords = /\b(urgente|socorro|remédio|hospital|médico|polícia|acidente|falecimento|crime|perdi tudo|desespero|dívida|bloqueio|roubo|assalto)\b/i;
    if (seriousKeywords.test(input) || (topic && seriousKeywords.test(topic))) {
      return {
        allowHumor: false,
        intensity: 'none',
        rationale: 'Contexto de alta sensibilidade ou urgência.'
      };
    }

    // 2. Modos de foco ou trabalho -> Sem humor ou estritamente profissional
    if (mode === 'foco' || mode === 'trabalho' || baseHumor === 0 || prefs.formality === 'formal') {
      return {
        allowHumor: false,
        intensity: 'none',
        rationale: 'Modo focado ou preferência formal ativa.'
      };
    }

    // 3. Verificação de repetição de humor (Anti-fadiga de piadas)
    const now = Date.now();
    this.recentHumorTimestamps = this.recentHumorTimestamps.filter(t => now - t < 120000); // 2 minutos
    if (this.recentHumorTimestamps.length >= 2 && mode !== 'amigo') {
      return {
        allowHumor: false,
        intensity: 'none',
        rationale: 'Frequência de humor recente controlada para não parecer artificial.'
      };
    }

    // 4. Modo Amigo ou humor configurado como alto
    if (mode === 'amigo' || baseHumor >= 2) {
      if (contextSummary?.isRepetitiveMistake) {
        this.recentHumorTimestamps.push(now);
        return {
          allowHumor: true,
          intensity: 'playful',
          rationale: 'Modo amigo com situação cotidiana recorrente.'
        };
      }
      this.recentHumorTimestamps.push(now);
      return {
        allowHumor: true,
        intensity: 'witty',
        rationale: 'Modo descontraído autorizado.'
      };
    }

    // 5. Humor leve ocasional (50% de probabilidade se o contexto for leve)
    if (baseHumor === 1 && Math.random() > 0.5) {
      this.recentHumorTimestamps.push(now);
      return {
        allowHumor: true,
        intensity: 'light',
        rationale: 'Humor leve contextual e espontâneo.'
      };
    }

    return {
      allowHumor: false,
      intensity: 'none',
      rationale: 'Resposta natural e objetiva mantida.'
    };
  }
}

export const globalHumorEngine = new HumorEngine();
