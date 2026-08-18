import { UserPreferences, CoreMemory } from './types.js';
import { globalHumorEngine, HumorEngine } from './humorEngine.js';
import { globalAntiRepetitionEngine, AntiRepetitionEngine } from './antiRepetitionEngine.js';
import { globalEmotionEngine, EmotionEngine, UserEmotion } from './emotionEngine.js';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  language: 'pt-BR',
  voice: 'Achird',
  speed: 1.0,
  humor: 1, // 0 = neutro, 1 = leve, 2 = espontâneo, 3 = bem-humorado
  formality: 'casual', // 'casual' | 'balanced' | 'formal'
  verbosity: 'direct', // 'direct' | 'detailed'
  proactivity: 'normal', // 'low' | 'normal' | 'high'
  mode: 'casa' // 'casa' | 'trabalho' | 'viagem' | 'foco' | 'zen' | 'amigo'
};

export class PersonalityEngine {
  private humorEngine: HumorEngine;
  private antiRepetition: AntiRepetitionEngine;
  private emotionEngine: EmotionEngine;

  constructor(
    humorEngine = globalHumorEngine,
    antiRepetition = globalAntiRepetitionEngine,
    emotionEngine = globalEmotionEngine
  ) {
    this.humorEngine = humorEngine;
    this.antiRepetition = antiRepetition;
    this.emotionEngine = emotionEngine;
  }

  /**
   * Modula o tom de resposta factual com base nas preferências, contexto e anti-repetição
   */
  composeDirectAnswer(
    subject: string,
    location: string,
    prefs: UserPreferences = DEFAULT_USER_PREFERENCES,
    options?: { isFresh?: boolean; daysAgo?: number; previousLocation?: string; emotion?: UserEmotion }
  ): string {
    const humor = prefs.humor ?? 1;
    const mode = prefs.mode || 'casa';
    const locPhrase = location.startsWith('em ') || location.startsWith('na ') || location.startsWith('no ') || location.startsWith('dentro ') || location.startsWith('em cima ') || location.startsWith('embaixo ')
      ? location
      : `na ${location}`;

    // Modo trabalho ou formal: direto e profissional
    if (mode === 'trabalho' || prefs.formality === 'formal') {
      const candidates = [`Está ${locPhrase}.`, `Consta ${locPhrase}.`, `Localizado ${locPhrase}.`];
      return this.antiRepetition.pickDistinctPhrase(candidates);
    }

    // Modo foco: ultra conciso
    if (mode === 'foco' || options?.emotion === 'rushed') {
      return `Tá ${locPhrase}.`;
    }

    // Se acabou de mudar
    if (options?.isFresh) {
      const candidates = [
        `Tá ${locPhrase}. Você acabou de guardar lá.`,
        `Tá ${locPhrase}. Você acabou de me falar.`,
        `Ficou ${locPhrase}.`
      ];
      return this.antiRepetition.pickDistinctPhrase(candidates);
    }

    // Se faz muito tempo (mais de 15 dias)
    if (options?.daysAgo && options.daysAgo > 15) {
      const candidates = [
        `Tá ${locPhrase}. Você me contou isso faz uns ${options.daysAgo} dias.`,
        `Pelo que você guardou faz um tempinho, tá ${locPhrase}.`,
        `Tá ${locPhrase}.`
      ];
      return this.antiRepetition.pickDistinctPhrase(candidates);
    }

    // Modo Amigo / Humor leve
    if (mode === 'amigo' || humor >= 2) {
      const candidates = [
        `Tá ${locPhrase}.`,
        `Tá guardado ${locPhrase}.`,
        `Deixou ${locPhrase}.`,
        `Pode pegar ${locPhrase}.`
      ];
      return this.antiRepetition.pickDistinctPhrase(candidates);
    }

    // Padrão natural brasileiro
    const candidates = [
      `Tá ${locPhrase}.`,
      `Você deixou ${locPhrase}.`,
      `Tá guardado ${locPhrase}.`,
      `Na última vez tava ${locPhrase}.`
    ];
    return this.antiRepetition.pickDistinctPhrase(candidates);
  }

  /**
   * Resposta de confirmação ao salvar ou atualizar algo
   */
  composeSaveConfirmation(
    subject: string,
    isUpdate = false,
    prefs: UserPreferences = DEFAULT_USER_PREFERENCES
  ): string {
    const humor = prefs.humor ?? 1;
    const mode = prefs.mode || 'casa';

    if (mode === 'foco') {
      return isUpdate ? 'Atualizado.' : 'Anotado.';
    }

    if (mode === 'trabalho' || humor === 0 || prefs.formality === 'formal') {
      const candidates = isUpdate
        ? ['Localização atualizada com sucesso.', 'Registro atualizado.']
        : ['Informação registrada com sucesso.', 'Guardado com sucesso.'];
      return this.antiRepetition.pickDistinctPhrase(candidates);
    }

    if (isUpdate) {
      const phrases = [
        'Atualizado.',
        'Fechou, anotei o novo lugar.',
        'Tá anotado o novo lugar.',
        'Beleza, atualizei aqui.',
        'Pronto, guardei o novo endereço.'
      ];
      return this.antiRepetition.pickDistinctPhrase(phrases);
    }

    const phrases = [
      'Anotado.',
      'Guardei.',
      'Fechou.',
      'Deixa comigo.',
      'Tá salvo.',
      'Beleza, memorizei.'
    ];
    return this.antiRepetition.pickDistinctPhrase(phrases);
  }

  /**
   * Resposta quando não encontra um item (honesto, natural, sem invenção)
   */
  composeNotFoundAnswer(
    subject: string,
    prefs: UserPreferences = DEFAULT_USER_PREFERENCES
  ): string {
    const mode = prefs.mode || 'casa';

    if (mode === 'foco') {
      return `Não achei ${subject}. Onde tá?`;
    }

    if (mode === 'trabalho' || prefs.humor === 0 || prefs.formality === 'formal') {
      return `Não encontrei registro sobre ${subject}. Gostaria de registrar agora?`;
    }

    const phrases = [
      `Ainda não lembro onde tá ${subject}. Se você me disser onde deixou, eu anoto agora.`,
      `Não achei aqui onde tá ${subject}. Onde você guardou?`,
      `Essa ainda não tá na memória. Me fala onde tá que eu guardo.`,
      `Ainda não tenho ${subject} anotado. Onde você colocou?`
    ];
    return this.antiRepetition.pickDistinctPhrase(phrases);
  }

  /**
   * Resposta de incerteza (quando confiança é média ou baixa)
   */
  composeUncertaintyAnswer(
    subject: string,
    location: string,
    confidence: 'high' | 'medium' | 'low' = 'medium'
  ): string {
    if (confidence === 'low') {
      return `Pelo que lembro, pode estar ${location}, mas não tenho certeza total. Dá uma olhadinha?`;
    }
    return `Acho que tá ${location}, mas me confirma se ainda tá lá?`;
  }

  /**
   * Resposta para lembrete criado
   */
  composeReminderConfirmation(
    content: string,
    timeFormatted: string | null,
    prefs: UserPreferences = DEFAULT_USER_PREFERENCES
  ): string {
    if (!timeFormatted) {
      const phrases = [`Fechado, te lembro de ${content}.`, `Beleza, lembrete anotado: ${content}.`, `Deixa comigo, te aviso sobre ${content}.`];
      return this.antiRepetition.pickDistinctPhrase(phrases);
    }
    const cleanContent = content ? (content.startsWith('de ') || content.startsWith('para ') || content.startsWith('pra ') ? content : `de ${content}`) : '';
    const phrases = [
      `Fechado. Eu te lembro ${cleanContent} ${timeFormatted}.`.replace(/\s+/g, ' '),
      `Anotado. Te aviso ${cleanContent} ${timeFormatted}.`.replace(/\s+/g, ' '),
      `Pode deixar. Te lembro ${cleanContent} ${timeFormatted}.`.replace(/\s+/g, ' ')
    ];
    return this.antiRepetition.pickDistinctPhrase(phrases);
  }

  /**
   * Resposta para saudação inicial com variedade natural
   */
  composeGreeting(timeOfDay: 'manha' | 'tarde' | 'noite', prefs: UserPreferences = DEFAULT_USER_PREFERENCES): string {
    if (prefs.mode === 'trabalho') {
      return timeOfDay === 'manha' ? 'Bom dia. Como posso ajudar?' : timeOfDay === 'tarde' ? 'Boa tarde. O que temos para organizar?' : 'Boa noite. Pronto para o que precisar.';
    }

    const greetings = [
      'Oi! Tô por aqui. O que você quer guardar ou encontrar hoje?',
      'Fala! O que manda hoje?',
      'Opa! Tudo certo por aí? Só me falar o que precisa lembrar.',
      'Boa! Tô pronto. O que vamos guardar ou achar?',
      'Tô ouvindo. Pode falar!'
    ];
    return this.antiRepetition.pickDistinctPhrase(greetings);
  }

  /**
   * Resposta para agradecimento
   */
  composeThanksResponse(prefs: UserPreferences = DEFAULT_USER_PREFERENCES): string {
    if (prefs.formality === 'formal' || prefs.mode === 'trabalho') {
      return 'À disposição sempre que precisar.';
    }
    const options = [
      'Tamo junto! Qualquer coisa é só chamar.',
      'Tranquilo! Sempre que precisar lembrar de algo, tô aqui.',
      'Fechou! Se precisar de mais alguma coisa, dá um grito.',
      'Valeu! Tô por aqui.',
      'Por nada! Conte comigo.'
    ];
    return this.antiRepetition.pickDistinctPhrase(options);
  }
}

export const globalPersonalityEngine = new PersonalityEngine();
