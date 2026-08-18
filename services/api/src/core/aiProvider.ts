import { GoogleGenAI } from '@google/genai';
import { CoreMemory, UserPreferences } from './types.js';
import { AI_TEXT_MODEL, AI_VISION_MODEL, AI_FALLBACK_MODEL } from './constants.js';
import { DEFAULT_USER_PREFERENCES } from './personalityEngine.js';

export interface AIProvider {
  isAvailable(): boolean;
  generateNaturalResponse(prompt: string, memories: CoreMemory[], prefs?: UserPreferences): Promise<string | null>;
  analyzePhoto(photoBase64: string, mimeType: string): Promise<string | null>;
}

export class GeminiAIProvider implements AIProvider {
  private client: GoogleGenAI | null = null;
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = (apiKey || process.env.GEMINI_API_KEY || '').trim();
    if (this.apiKey) {
      this.client = new GoogleGenAI({
        apiKey: this.apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });
    }
  }

  isAvailable(): boolean {
    return !!this.client && !!this.apiKey;
  }

  async generateNaturalResponse(userMessage: string, memories: CoreMemory[], prefs: UserPreferences = DEFAULT_USER_PREFERENCES): Promise<string | null> {
    if (!this.client) return null;

    const memoryFacts = memories.map(m => {
      const loc = m.location || 'não informado';
      const prev = m.previous_locations?.length ? m.previous_locations.join(', ') : 'nenhum';
      return `- Item: "${m.subject || m.title}" | Local atual: "${loc}" | Locais anteriores: [${prev}] | Categoria: "${m.category}" | Detalhes: "${m.content}" | Confiança: "${m.confidence}"`;
    }).join('\n');

    const humorTone = prefs.humor === 0
      ? 'Objetivo e neutro, sem piadas ou brincadeiras.'
      : prefs.humor === 1
      ? 'Leve e acolhedor, tom de conversa normal entre amigos.'
      : prefs.humor === 2
      ? 'Espontâneo, caloroso e simpático.'
      : 'Bem-humorado com descontração brasileira moderada (mas nunca forçando piada em dados factuais!).';

    const formalityTone = prefs.formality === 'formal'
      ? 'Formal e cortês.'
      : prefs.formality === 'casual'
      ? 'Informal e próximo.'
      : 'Equilibrado e natural.';

    const modeDirective = prefs.mode === 'trabalho'
      ? 'Modo Trabalho ativo: Seja extremamente conciso, direto e focado no objetivo.'
      : prefs.mode === 'viagem'
      ? 'Modo Viagem ativo: Destaque horários, documentos e reservas com precisão.'
      : 'Modo Casa ativo: Tom leve e prático para o dia a dia.';

    const prompt = `Você é o Titi (Titi Agent), o assistente pessoal brasileiro e Segundo Cérebro do usuário.
Você é brasileiro, próximo, esperto, caloroso e natural.
Pode usar expressões como "fechou", "boa", "tá aí", "deixa comigo", "tranquilo", "vish", "tamo junto" somente quando fizer sentido no contexto.
Humor é tempero, não obrigação. Nunca coloque piada em toda resposta e nunca repita bordões.
Nunca invente fatos, nunca finja consciência humana ou emoções profundas falsas.

DIRETRIZES DE PERSONALIDADE:
- Tom de Humor: ${humorTone}
- Formalidade: ${formalityTone}
- Contexto: ${modeDirective}
- NUNCA use emojis no texto falado (evite '😂', '😎', '😉' para que o sintetizador de voz não leia 'cara de rir' ou 'alegria').
- Se o usuário perguntar por algo que NÃO está na memória, admita com simpatia que não sabe sem inventar.

BASE DE MEMÓRIAS VERDADEIRAS DO USUÁRIO:
${memoryFacts || '(Nenhuma memória cadastrada ainda)'}

Pergunta ou fala do usuário: "${userMessage}"
Resposta falada direta, natural e sem emojis:`;

    const candidateModels = [AI_TEXT_MODEL, AI_FALLBACK_MODEL];
    for (const model of candidateModels) {
      try {
        const response = await this.client.models.generateContent({
          model,
          contents: prompt
        });
        const text = response.text?.trim();
        if (text) return text;
      } catch (err) {
        continue;
      }
    }

    return null;
  }

  async analyzePhoto(photoBase64: string, mimeType: string): Promise<string | null> {
    if (!this.client) return null;

    try {
      const response = await this.client.models.generateContent({
        model: AI_VISION_MODEL,
        contents: [
          {
            text: 'Analise esta imagem para um assistente de memória pessoal brasileiro (Titi). Retorne apenas uma frase curta, direta e natural em português do Brasil indicando o que a pessoa está guardando ou onde está (ex: "Guardei a chave na bancada da cozinha" ou "Documento CNH em cima da mesa"). Sem markdown, sem emojis.'
          },
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: photoBase64
            }
          }
        ]
      });
      return response.text?.trim() || null;
    } catch {
      return null;
    }
  }
}
