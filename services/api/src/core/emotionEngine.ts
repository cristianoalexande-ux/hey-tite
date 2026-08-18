export type UserEmotion =
  | 'neutral'
  | 'friendly'
  | 'amused'
  | 'happy'
  | 'serious'
  | 'empathetic'
  | 'reassuring'
  | 'surprised'
  | 'rushed';

export class EmotionEngine {
  /**
   * Detecta o estado emocional da fala do usuário
   */
  detectEmotion(text: string): UserEmotion {
    const lower = text.toLowerCase();

    // Rushed / Pressa
    if (/\b(rápido|corre|rápida|depressa|pressa|sem tempo|fala logo|agiliza)\b/.test(lower) || lower.includes('com pressa') || lower.includes('muita pressa')) {
      return 'rushed';
    }

    // Serious / Preocupação ou gravidade
    if (/\b(urgente|preocupado|perigo|problema grave|remédio|hospital|passando mal|roubaram|perdi tudo)\b/.test(lower)) {
      return 'serious';
    }

    // Amused / Brincadeira ou risada
    if (/\b(kkk|haha|rsrs|brincadeira|piada|engraçado|de novo perdi|sou um desastre)\b/.test(lower)) {
      return 'amused';
    }

    // Happy / Entusiasmo
    if (/\b(show|maravilha|perfeito|valeu demais|excelente|que bom|consegui|deu certo)\b/.test(lower)) {
      return 'happy';
    }

    // Empathetic / Desânimo
    if (/\b(triste|chateado|cansado|exausto|difícil|complicado|não aguento mais)\b/.test(lower)) {
      return 'empathetic';
    }

    // Surprised
    if (/\b(nossa|caramba|sério|não acredito|eita|uau)\b/.test(lower)) {
      return 'surprised';
    }

    // Friendly
    if (/\b(oi|olá|titi|bom dia|boa tarde|boa noite|tudo bem|como vai|amigo)\b/.test(lower)) {
      return 'friendly';
    }

    return 'neutral';
  }
}

export const globalEmotionEngine = new EmotionEngine();
