import { cleanTextForSpeech } from './voiceEngine.js';

export interface ElevenLabsVoiceInfo {
  id: string;
  name: string;
  lang: string;
  gender: 'male' | 'female' | 'custom';
  description: string;
  previewUrl?: string;
  category?: string;
  isCustom: boolean;
  provider: 'elevenlabs';
}

export class ElevenLabsVoiceService {
  private apiKey: string;
  private defaultVoiceId: string;
  private ttsModel: string;
  private sttModel: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';

  constructor(config?: {
    apiKey?: string;
    defaultVoiceId?: string;
    ttsModel?: string;
    sttModel?: string;
  }) {
    this.apiKey = (config?.apiKey || process.env.ELEVENLABS_API_KEY || '').trim();
    this.defaultVoiceId = (config?.defaultVoiceId || process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM').trim();
    this.ttsModel = (config?.ttsModel || process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5').trim();
    this.sttModel = (config?.sttModel || process.env.ELEVENLABS_STT_MODEL || 'scribe_v2').trim();
  }

  isConfigured(): boolean {
    return !!this.apiKey && this.apiKey.length > 5;
  }

  isTtsConfigured(): boolean {
    return this.isConfigured();
  }

  isSttConfigured(): boolean {
    return this.isConfigured();
  }

  getDefaultVoiceId(): string {
    return this.defaultVoiceId;
  }

  getTtsModel(): string {
    return this.ttsModel;
  }

  getSttModel(): string {
    return this.sttModel;
  }

  /**
   * Consulta a API da ElevenLabs para obter as vozes disponíveis na conta.
   * Não expõe a chave de API para o chamador.
   */
  async listVoices(): Promise<ElevenLabsVoiceInfo[]> {
    if (!this.isConfigured()) {
      return [];
    }

    try {
      const response = await fetch(`${this.baseUrl}/voices`, {
        method: 'GET',
        headers: {
          'xi-api-key': this.apiKey,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        console.warn(`[ElevenLabs] Falha ao listar vozes: HTTP ${response.status}`);
        return [];
      }

      const data: any = await response.json();
      const voicesList = Array.isArray(data?.voices) ? data.voices : [];

      return voicesList.map((v: any) => {
        const labels = v.labels || {};
        const gender = labels.gender === 'female' ? 'female' : labels.gender === 'male' ? 'male' : 'custom';
        const lang = labels.language || labels.accent || 'pt-BR';
        const description = labels.description || v.description || (labels.accent ? `Sotaque ${labels.accent}` : 'Voz Neural ElevenLabs');

        return {
          id: v.voice_id,
          name: v.name || 'Voz ElevenLabs',
          lang,
          gender,
          description,
          previewUrl: v.preview_url || undefined,
          category: v.category || 'premade',
          isCustom: v.category === 'cloned' || v.category === 'generated',
          provider: 'elevenlabs'
        };
      });
    } catch (err: any) {
      console.warn('[ElevenLabs] Erro de rede ao listar vozes:', err?.message);
      return [];
    }
  }

  /**
   * Valida se um determinado Voice ID existe ou é acessível na ElevenLabs.
   */
  async validateVoice(voiceId: string): Promise<boolean> {
    if (!this.isConfigured() || !voiceId) return false;

    try {
      const response = await fetch(`${this.baseUrl}/voices/${voiceId}`, {
        method: 'GET',
        headers: {
          'xi-api-key': this.apiKey,
          'Accept': 'application/json'
        }
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Sintetiza texto em fala via ElevenLabs TTS.
   * Garante que o voiceId especificado pelo usuário é estritamente encaminhado para a API.
   */
  async synthesize(
    text: string,
    voiceId?: string,
    options?: { speed?: number }
  ): Promise<{ audioBase64: string; mimeType: string; provider: 'elevenlabs'; voiceId: string } | null> {
    if (!this.isConfigured()) return null;

    const clean = cleanTextForSpeech(text);
    if (!clean) return null;

    const actualVoiceId = (voiceId && voiceId.trim()) ? voiceId.trim() : this.defaultVoiceId;
    const speed = options?.speed && options.speed >= 0.5 && options.speed <= 2.0 ? options.speed : 1.0;

    try {
      const payload = {
        text: clean,
        model_id: this.ttsModel,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
          speed
        }
      };

      const response = await fetch(`${this.baseUrl}/text-to-speech/${actualVoiceId}`, {
        method: 'POST',
        headers: {
          'xi-api-key': this.apiKey,
          'Content-Type': 'application/json',
          'Accept': 'audio/mpeg'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.warn(`[ElevenLabs] Erro na síntese de voz (HTTP ${response.status}):`, errorText);
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const audioBase64 = buffer.toString('base64');

      return {
        audioBase64,
        mimeType: 'audio/mpeg',
        provider: 'elevenlabs',
        voiceId: actualVoiceId
      };
    } catch (err: any) {
      console.warn('[ElevenLabs] Erro na chamada de síntese:', err?.message);
      return null;
    }
  }

  /**
   * Transcreve áudio via ElevenLabs Scribe STT.
   */
  async transcribe(
    audioBuffer: Buffer,
    mimeType: string = 'audio/webm',
    fileName: string = 'audio.webm'
  ): Promise<{ text: string; provider: 'elevenlabs'; languageCode?: string } | null> {
    if (!this.isConfigured()) return null;
    if (!audioBuffer || audioBuffer.length === 0) return null;

    try {
      const formData = new FormData();
      const uint8Array = new Uint8Array(audioBuffer);
      const blob = new Blob([uint8Array], { type: mimeType });
      formData.append('file', blob, fileName);
      formData.append('model_id', this.sttModel);
      formData.append('language_code', 'por'); // Português

      const response = await fetch(`${this.baseUrl}/speech-to-text`, {
        method: 'POST',
        headers: {
          'xi-api-key': this.apiKey
        },
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.warn(`[ElevenLabs STT] Falha na transcrição (HTTP ${response.status}):`, errorText);
        return null;
      }

      const data: any = await response.json();
      const text = String(data?.text || '').trim();

      if (!text) return null;

      return {
        text,
        provider: 'elevenlabs',
        languageCode: data?.language_code || 'por'
      };
    } catch (err: any) {
      console.warn('[ElevenLabs STT] Erro ao transcrever:', err?.message);
      return null;
    }
  }
}

export const globalElevenLabsService = new ElevenLabsVoiceService();
