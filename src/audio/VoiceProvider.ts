import { AudioState, UserPreferences } from '../types';

export function cleanTextForSpeech(text: string): string {
  if (!text) return '';
  return text
    // 1. Remove blocos de código e markdown inline
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[\s\S]*?`/g, '')
    // 2. Remove emojis e pictogramas Unicode
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{200D}\u{FE00}-\u{FE0F}\u{E0020}-\u{E007F}\u{2700}-\u{27BF}]/gu, '')
    // 3. Remove emoticons ASCII
    .replace(/(?:[:;=8][\-o\*\']?[)\](\/\\OpPDd])+/g, '')
    // 4. Remove descrições de imagem/emojis
    .replace(/\b(cara de rir|rosto sorridente|rosto rindo|emoji de rir|alegria)\b/gi, '')
    // 5. Pronúncia fonética natural de siglas no Brasil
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

export type MicState =
  | 'idle'
  | 'requesting_permission'
  | 'recording'
  | 'processing'
  | 'transcribing'
  | 'error';

export interface TranscriptionResult {
  text: string;
  provider: 'elevenlabs' | 'browser';
  language?: string;
}

export class VoiceProvider {
  private audioCtx: AudioContext | null = null;
  private currentAudioElement: HTMLAudioElement | null = null;
  private stateChangeCallbacks: Array<(state: AudioState) => void> = [];
  private micStateCallbacks: Array<(state: MicState) => void> = [];
  private currentState: AudioState = 'idle';
  private currentMicState: MicState = 'idle';

  // Gravação de Microfone
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  // Browser Web Speech fallback
  private recognition: any = null;

  constructor() {
    // Lazy AudioContext initialization on first user interaction
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtxClass) {
        this.audioCtx = new AudioCtxClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  onStateChange(cb: (state: AudioState) => void) {
    this.stateChangeCallbacks.push(cb);
  }

  onMicStateChange(cb: (state: MicState) => void) {
    this.micStateCallbacks.push(cb);
  }

  setState(state: AudioState) {
    this.currentState = state;
    for (const cb of this.stateChangeCallbacks) {
      cb(state);
    }
  }

  setMicState(state: MicState) {
    this.currentMicState = state;
    for (const cb of this.micStateCallbacks) {
      cb(state);
    }
  }

  getState(): AudioState {
    return this.currentState;
  }

  getMicState(): MicState {
    return this.currentMicState;
  }

  // --- AUDIO CUES SINTETIZADOS ---
  playBeep() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {}
  }

  playDoubleBeep() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(640, now);
      gain1.gain.setValueAtTime(0.07, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.08);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(840, now + 0.1);
      gain2.gain.setValueAtTime(0.07, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.22);
    } catch {}
  }

  playReminderChime() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // Dó, Mi, Sol, Dó
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        gain.gain.setValueAtTime(0.06, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.25);
      });
    } catch {}
  }

  playErrorTone() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }

  // --- INTERRUPÇÃO INSTANTÂNEA ---
  stopSpeaking() {
    if (this.currentAudioElement) {
      try {
        this.currentAudioElement.pause();
        this.currentAudioElement.currentTime = 0;
        this.currentAudioElement = null;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (this.currentState === 'speaking' || this.currentState === 'thinking') {
      this.setState('idle');
    }
  }

  // --- SÍNTESE DE VOZ COM ELEVENLABS / GEMINI / BROWSER ---
  async speak(text: string, prefs?: UserPreferences): Promise<void> {
    const clean = cleanTextForSpeech(text);
    if (!clean) return;

    this.stopSpeaking();
    this.setState('thinking');

    const voice = prefs?.voice || 'Achird';
    const rate = prefs?.speed || 1.0;

    // 1. Tenta sintetizar no servidor (ElevenLabs Primary ou Gemini Neural TTS)
    try {
      const res = await fetch('/api/voice/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, voice, rate })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.audioBase64) {
          await this.playAudioBase64(data.audioBase64, data.mimeType || 'audio/mp3', rate);
          return;
        }
      }
    } catch (err) {
      console.warn('Falha no servidor TTS, tentando Web Speech API local:', err);
    }

    // 2. Fallback para síntese de voz local do navegador
    this.speakLocalBrowser(clean, rate);
  }

  private playAudioBase64(base64: string, mimeType: string, playbackRate = 1.0): Promise<void> {
    return new Promise((resolve) => {
      try {
        const audioSrc = `data:${mimeType};base64,${base64}`;
        const audio = new Audio(audioSrc);
        audio.playbackRate = playbackRate;
        this.currentAudioElement = audio;

        audio.onplay = () => {
          this.setState('speaking');
        };

        audio.onended = () => {
          this.currentAudioElement = null;
          this.setState('idle');
          resolve();
        };

        audio.onerror = () => {
          this.currentAudioElement = null;
          this.setState('idle');
          resolve();
        };

        audio.play().catch(() => {
          this.setState('idle');
          resolve();
        });
      } catch {
        this.setState('idle');
        resolve();
      }
    });
  }

  private speakLocalBrowser(cleanText: string, rate = 1.0) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.setState('idle');
      return;
    }

    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'pt-BR';
    utter.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const ptVoices = voices.filter(v => v.lang.startsWith('pt') || v.lang.includes('BR'));
    if (ptVoices.length > 0) {
      const preferred = ptVoices.find(v => !v.name.includes('Luciana') && !v.name.includes('Yelda')) || ptVoices[0];
      utter.voice = preferred;
    }

    utter.onstart = () => {
      this.setState('speaking');
    };

    utter.onend = () => {
      this.setState('idle');
    };

    utter.onerror = () => {
      this.setState('idle');
    };

    window.speechSynthesis.speak(utter);
  }

  // --- GERENCIAMENTO DE MICROFONE SEGURO E TRANSCRIÇÃO ---

  /**
   * Inicia gravação com MediaRecorder para envio ao ElevenLabs STT Scribe
   */
  async startRecording(): Promise<void> {
    this.stopSpeaking();
    this.cleanupMicrophone();

    this.setMicState('requesting_permission');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      this.mediaStream = stream;
      this.audioChunks = [];

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      this.mediaRecorder = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      recorder.start(250);
      this.setMicState('recording');
      this.setState('listening');
    } catch (err: any) {
      console.error('[VoiceProvider] Erro ao acessar microfone:', err);
      this.cleanupMicrophone();
      this.setMicState('error');
      this.setState('idle');
      throw err;
    }
  }

  /**
   * Finaliza a gravação e envia para o servidor transcrever com ElevenLabs STT
   */
  async stopRecordingAndTranscribe(): Promise<TranscriptionResult | null> {
    if (!this.mediaRecorder || this.currentMicState !== 'recording') {
      this.cleanupMicrophone();
      this.setMicState('idle');
      return null;
    }

    this.setMicState('processing');

    return new Promise((resolve) => {
      const recorder = this.mediaRecorder!;

      recorder.onstop = async () => {
        try {
          const audioBlob = new Blob(this.audioChunks, { type: recorder.mimeType || 'audio/webm' });
          this.cleanupMicrophone();

          if (audioBlob.size < 100) {
            this.setMicState('idle');
            this.setState('idle');
            resolve(null);
            return;
          }

          this.setMicState('transcribing');

          // Envia para o endpoint do servidor
          const formData = new FormData();
          formData.append('file', audioBlob, 'voice_input.webm');

          const response = await fetch('/api/voice/transcribe', {
            method: 'POST',
            body: formData
          });

          if (response.ok) {
            const data = await response.json();
            if (data.ok && data.text) {
              this.setMicState('idle');
              resolve({
                text: data.text,
                provider: data.provider || 'elevenlabs',
                language: data.language
              });
              return;
            }
          }

          // Se ElevenLabs STT não estiver configurado no servidor, sinaliza null para fallback
          this.setMicState('idle');
          resolve(null);
        } catch (err) {
          console.warn('[VoiceProvider] Erro na transcrição no servidor:', err);
          this.cleanupMicrophone();
          this.setMicState('idle');
          resolve(null);
        }
      };

      try {
        recorder.stop();
      } catch {
        this.cleanupMicrophone();
        this.setMicState('idle');
        resolve(null);
      }
    });
  }

  cleanupMicrophone() {
    if (this.mediaRecorder) {
      try {
        if (this.mediaRecorder.state !== 'inactive') {
          this.mediaRecorder.stop();
        }
      } catch {}
      this.mediaRecorder = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      this.mediaStream = null;
    }

    this.audioChunks = [];
  }
}

export const globalVoiceProvider = new VoiceProvider();
