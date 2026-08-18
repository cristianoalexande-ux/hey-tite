export type AudioState =
  | 'idle'
  | 'listening'
  | 'understanding'
  | 'thinking'
  | 'searching_memory'
  | 'using_tool'
  | 'speaking'
  | 'interrupted'
  | 'waiting'
  | 'error';

export interface UserPreferences {
  language: string;
  voice: string;
  speed: number;
  humor: 0 | 1 | 2 | 3;
  formality: 'casual' | 'balanced' | 'formal';
  verbosity: 'direct' | 'detailed';
  proactivity: 'low' | 'normal' | 'high';
  mode: 'casa' | 'trabalho' | 'viagem' | 'foco' | 'zen' | 'amigo';
  customVoice?: {
    sampleData?: string;
    name?: string;
    pitch?: number;
    speed?: number;
    baseVoice?: string;
    isCloned?: boolean;
    createdAt?: string;
  };
}

export interface MemoryHistoryEntry {
  id: string;
  action: 'create' | 'update' | 'relocate' | 'archive' | 'supersede' | 'restore';
  previous_location?: string | null;
  new_location?: string | null;
  timestamp: string;
  details?: string;
  confirmedBy?: string;
}

export interface CoreMemory {
  id: string;
  user_id?: string;
  subject: string;
  title?: string;
  content: string;
  type?: string;
  category?: string;
  location?: string | null;
  previous_locations?: string[];
  attributes?: {
    brand?: string | null;
    color?: string | null;
    model?: string | null;
    nickname?: string | null;
    owner?: string | null;
    value?: number | null;
    hierarchy?: string[];
    tags?: string[];
  };
  entities?: string[];
  aliases?: string[];
  relations?: Array<{ targetId: string; targetSubject: string; relationType: string }>;
  history?: MemoryHistoryEntry[];
  reminder_at?: string | null;
  observed_at: string;
  created_at: string;
  updated_at: string;
  confidence?: 'high' | 'medium' | 'low';
  source?: string;
  source_media?: string | null;
  status?: string;
}

export type Memory = CoreMemory;

export interface ChatLine {
  role: 'user' | 'titi';
  text: string;
  silent?: boolean;
  planStatus?: 'planning' | 'running' | 'waiting_confirmation' | 'completed' | 'partial' | 'failed';
  planSteps?: Array<{
    id: string;
    tool: string;
    status: string;
    description: string;
    result?: any;
    error?: string;
  }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'titi';
  text: string;
  timestamp: string;
  intent?: string;
  sound_cue?: 'beep' | 'double_beep' | 'reminder_chime' | 'error_tone' | 'none';
  memories?: CoreMemory[];
  saved?: boolean;
  updated?: boolean;
  clarify?: boolean;
  options?: string[];
  isNeuralVoice?: boolean;
}
