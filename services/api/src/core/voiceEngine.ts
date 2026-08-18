import { GoogleGenAI, Modality } from '@google/genai';
import { AI_VOICE_MODEL, DEFAULT_VOICE } from './constants.js';
import { ElevenLabsVoiceService, globalElevenLabsService } from './elevenLabsService.js';

export function cleanTextForSpeech(text: string): string {
  if (!text) return '';
  return text
    // 1. Remove blocos de código e markdown inline antes de remover caracteres soltos
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[\s\S]*?`/g, '')
    // 2. Remove emojis e pictogramas Unicode (incluindo sparkles, símbolos, rostos)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{200D}\u{FE00}-\u{FE0F}\u{E0020}-\u{E007F}\u{2700}-\u{27BF}]/gu, '')
    // 3. Remove emoticons ASCII
    .replace(/(?:[:;=8][\-o\*\']?[)\](\/\\OpPDd])+/g, '')
    // 4. Remove descrições de imagem/emojis
    .replace(/\b(cara de rir|rosto sorridente|rosto rindo|emoji de rir|alegria)\b/gi, '')
    // 5. Pronúncia fonética natural de siglas e termos no Brasil
    .replace(/\bRG\b/g, 'érre gê')
    .replace(/\bCNH\b/g, 'cê ene agá')
    .replace(/\bCPF\b/g, 'cê pê éfe')
    .replace(/\bCRLV\b/g, 'cê érre éle vê')
    .replace(/\bIPVA\b/g, 'i pê vê á')
    .replace(/\bPIX\b/gi, 'píquis')
    .replace(/\bNFC\b/gi, 'ene éfe cê')
    .replace(/\bGPS\b/gi, 'gê pê ésse')
    .replace(/\bWi-Fi\b/gi, 'uai fái')
    .replace(/\bUSB\b/gi, 'u ésse bê')
    .replace(/\bAPI\b/gi, 'a pê í')
    .replace(/\bIA\b/g, 'i á')
    .replace(/\bTTS\b/gi, 'tê tê ésse')
    .replace(/\bSDK\b/gi, 'ésse dê cá')
    .replace(/\bURL\b/gi, 'u érre éle')
    // 6. Remove formatação markdown residual e marcadores
    .replace(/[*_#~`•|]/g, '')
    .replace(/^\s*[-•]\s*/gm, '')
    .replace(/\[.*?\]/g, '')
    // 7. Normaliza pontuação para pausas naturais
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

export class VoiceEngine {
  private ai: GoogleGenAI | null = null;
  private elevenLabs: ElevenLabsVoiceService;

  constructor(apiKey?: string, elevenLabsService?: ElevenLabsVoiceService) {
    this.elevenLabs = elevenLabsService || globalElevenLabsService;
    if (apiKey) {
      this.ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });
    }
  }

  isElevenLabsConfigured(): boolean {
    return this.elevenLabs.isConfigured();
  }

  isNeuralAvailable(): boolean {
    return this.elevenLabs.isConfigured() || !!this.ai;
  }

  getElevenLabsService(): ElevenLabsVoiceService {
    return this.elevenLabs;
  }

  /**
   * Síntese com pipeline unificado:
   * 1. ElevenLabs TTS (quando configurado)
   * 2. Gemini Neural TTS (fallback no backend)
   * 3. Retorna null para o frontend fazer fallback para Web Speech API
   */
  async synthesize(
    text: string,
    voiceNameOrId: string = DEFAULT_VOICE,
    options?: { speed?: number; mode?: string }
  ): Promise<{ audioBase64: string; mimeType: string; provider: 'elevenlabs' | 'gemini'; voiceId: string } | null> {
    const clean = cleanTextForSpeech(text);
    if (!clean) return null;

    // 1. Prioridade: ElevenLabs TTS
    if (this.elevenLabs.isConfigured()) {
      const elResult = await this.elevenLabs.synthesize(clean, voiceNameOrId, options);
      if (elResult) {
        return elResult;
      }
    }

    // 2. Fallback: Gemini Neural TTS
    if (this.ai) {
      const geminiResult = await this.synthesizeGemini(clean, voiceNameOrId);
      if (geminiResult) {
        return {
          ...geminiResult,
          provider: 'gemini',
          voiceId: voiceNameOrId
        };
      }
    }

    return null;
  }

  async synthesizeNeural(
    text: string,
    voiceName: string = DEFAULT_VOICE,
    options?: { speed?: number; mode?: string }
  ): Promise<{ audioBase64: string; mimeType: string } | null> {
    return this.synthesize(text, voiceName, options);
  }

  private async synthesizeGemini(
    cleanText: string,
    voiceName: string = DEFAULT_VOICE
  ): Promise<{ audioBase64: string; mimeType: string } | null> {
    if (!this.ai) return null;

    const validVoices = [
      'Achird',
      'Zubenelgenubi',
      'Despina',
      'Achernar',
      'Gacrux',
      'Charon',
      'Puck',
      'Fenrir',
      'Zephyr',
      'Kore',
      'Aoede'
    ];
    const chosenVoice = validVoices.includes(voiceName) ? voiceName : DEFAULT_VOICE;

    try {
      const response = await this.ai.models.generateContent({
        model: AI_VOICE_MODEL,
        contents: [
          {
            parts: [
              {
                text: `Diga de forma humana, natural, expressiva e próxima em português brasileiro casual: ${cleanText}`
              }
            ]
          }
        ],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: chosenVoice }
            }
          }
        }
      });

      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      const mimeType = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.mimeType || 'audio/mp3';

      if (audioData) {
        return {
          audioBase64: audioData,
          mimeType
        };
      }
    } catch (err) {
      console.warn('Gemini Neural TTS synthesis fallback:', err);
    }
    return null;
  }
}
