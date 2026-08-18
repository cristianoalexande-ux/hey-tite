import 'dotenv/config';
import path from 'node:path';

export interface TitiConfig {
  server: {
    port: number;
    nodeEnv: string;
    localMode: boolean;
    maxUploadSizeBytes: number;
  };
  gemini: {
    apiKey: string;
    textModel: string;
    visionModel: string;
    voiceModel: string;
    fallbackModel: string;
    isConfigured: boolean;
  };
  elevenLabs: {
    apiKey: string;
    defaultVoiceId: string;
    ttsModel: string;
    sttModel: string;
    isConfigured: boolean;
  };
  supabase: {
    url: string;
    serviceRoleKey: string;
    isConfigured: boolean;
  };
  storage: {
    localDbFile: string;
  };
}

const geminiApiKey = String(process.env.GEMINI_API_KEY || '').trim();
const elevenLabsApiKey = String(process.env.ELEVENLABS_API_KEY || '').trim();
const elevenLabsVoiceId = String(process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM').trim();
const supabaseUrl = String(process.env.SUPABASE_URL || '').trim();
const supabaseKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const isLocalMode = String(process.env.LOCAL_MODE || 'true').toLowerCase() === 'true';

export const config: TitiConfig = {
  server: {
    port: Number(process.env.PORT || 3000),
    nodeEnv: process.env.NODE_ENV || 'development',
    localMode: isLocalMode,
    maxUploadSizeBytes: 15 * 1024 * 1024 // 15MB
  },
  gemini: {
    apiKey: geminiApiKey,
    textModel: process.env.AI_TEXT_MODEL || process.env.AI_MODEL || 'gemini-3.7-flash',
    visionModel: process.env.AI_VISION_MODEL || 'gemini-3.1-flash-lite-image',
    voiceModel: process.env.AI_VOICE_MODEL || 'gemini-3.1-flash-tts-preview',
    fallbackModel: 'gemini-3.7-flash',
    isConfigured: geminiApiKey.length > 5
  },
  elevenLabs: {
    apiKey: elevenLabsApiKey,
    defaultVoiceId: elevenLabsVoiceId,
    ttsModel: process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5',
    sttModel: process.env.ELEVENLABS_STT_MODEL || 'scribe_v2',
    isConfigured: elevenLabsApiKey.length > 5
  },
  supabase: {
    url: supabaseUrl,
    serviceRoleKey: supabaseKey,
    isConfigured: !!(supabaseUrl && supabaseKey && !isLocalMode)
  },
  storage: {
    localDbFile: path.resolve(process.env.LOCAL_DB_FILE || 'services/api/data/hey-titi.json')
  }
};

export const isGeminiConfigured = () => config.gemini.isConfigured;
export const isElevenLabsConfigured = () => config.elevenLabs.isConfigured;
export const isVoiceIdConfigured = () => !!(config.elevenLabs.defaultVoiceId && config.elevenLabs.defaultVoiceId.trim().length > 0);
export const isSupabaseConfigured = () => config.supabase.isConfigured;
