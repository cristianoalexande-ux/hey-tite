// Modelos centrais e nomes padronizados do Hey Titi Agent
export const AI_TEXT_MODEL = 'gemini-3.7-flash';
export const AI_VOICE_MODEL = 'gemini-3.1-flash-tts-preview';
export const AI_VISION_MODEL = 'gemini-3.1-flash-lite-image';
export const AI_FALLBACK_MODEL = 'gemini-3.7-flash';

// Vozes Neurais Humanas Suportadas pelo Titi Voice Engine (Avaliadas para Português Brasileiro)
export const NEURAL_VOICES = [
  { id: 'Achird', name: 'Achird (Natural & Fluida)', desc: 'Masculina • Tom amigável, fluído e caloroso', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Zubenelgenubi', name: 'Zubenelgenubi (Conversacional & Casual)', desc: 'Masculina • Ritmo solto, expressivo e espontâneo', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Despina', name: 'Despina (Clara & Acolhedora)', desc: 'Feminina • Suave, calorosa e compreensiva', lang: 'pt-BR', gender: 'female', isPreset: true },
  { id: 'Achernar', name: 'Achernar (Firme & Confiante)', desc: 'Masculina • Voz madura, segura e equilibrada', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Gacrux', name: 'Gacrux (Profunda & Serena)', desc: 'Masculina • Tom focado, estável e calmo', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Charon', name: 'Charon (Titi Clássico)', desc: 'Masculina • Natural, companheiro e próximo', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Puck', name: 'Puck (Titi Parceiro)', desc: 'Masculina • Jovem, dinâmica e ágil', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Fenrir', name: 'Fenrir (Titi Foco)', desc: 'Masculina • Segura, profissional e confiável', lang: 'pt-BR', gender: 'male', isPreset: true },
  { id: 'Zephyr', name: 'Zephyr (Titi Calmo)', desc: 'Feminina • Suave, empática e acolhedora', lang: 'pt-BR', gender: 'female', isPreset: true },
  { id: 'Kore', name: 'Kore (Titi Gentil)', desc: 'Feminina • Clara, límpida e precisa', lang: 'pt-BR', gender: 'female', isPreset: true },
  { id: 'Aoede', name: 'Aoede (Titi Melódico)', desc: 'Feminina • Expressiva, fluida e articulada', lang: 'pt-BR', gender: 'female', isPreset: true }
] as const;

export const DEFAULT_VOICE = 'Achird';

