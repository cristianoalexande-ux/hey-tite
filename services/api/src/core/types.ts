export type EntityType =
  | 'object'
  | 'document'
  | 'vehicle'
  | 'pet'
  | 'person'
  | 'place'
  | 'idea'
  | 'event'
  | 'reminder'
  | 'photo'
  | 'project'
  | 'routine'
  | 'preference'
  | 'context_temporary';

export type MemoryType =
  | 'factual'
  | 'preference'
  | 'temporal'
  | 'spatial'
  | 'episodic'
  | 'project'
  | 'routine'
  | 'context_temporary'
  | 'idea'
  | 'reminder'
  | 'photo';

export type MemorySource = 'voice' | 'chat' | 'photo' | 'manual' | 'inbox' | 'system' | 'ocr';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type MemoryStatus = 'active' | 'archived' | 'superseded' | 'deleted';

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

export interface MemoryRelation {
  targetId: string;
  targetSubject: string;
  relationType: 'belongs_to' | 'located_in' | 'part_of' | 'associated_with' | 'owner_of' | 'backup_of' | 'depends_on';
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
  user_id: string;
  subject: string;
  title: string;
  content: string;
  type: EntityType | MemoryType;
  category: string;
  location: string | null;
  previous_locations: string[];
  attributes: {
    brand?: string | null;
    color?: string | null;
    model?: string | null;
    nickname?: string | null;
    owner?: string | null;
    value?: number | null;
    purpose?: string | null;
    event_date?: string | null;
    expires_at?: string | null;
    hierarchy?: string[]; // e.g. ["casa", "cozinha", "gaveta 2"]
    project_id?: string | null;
    tags?: string[];
  };
  entities: string[];
  aliases: string[];
  relations: MemoryRelation[];
  history: MemoryHistoryEntry[];
  reminder_at: string | null;
  observed_at: string;
  created_at: string;
  updated_at: string;
  confidence: ConfidenceLevel;
  source: MemorySource;
  source_media: string | null;
  status: MemoryStatus;
  supersedes: string | null;
  version?: number;
}

export interface UserPreferences {
  language: string; // 'pt-BR'
  voice: string; // 'Charon' | 'Puck' | 'Fenrir' | 'Zephyr' | 'Kore' | 'Aoede' | 'custom'
  speed: number; // 0.8 to 1.3
  humor: 0 | 1 | 2 | 3; // 0=neutro, 1=leve, 2=espontâneo, 3=bem-humorado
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

export interface ConversationTurn {
  id: string;
  role: 'user' | 'titi';
  text: string;
  timestamp: string;
  intent?: string;
  subject?: string;
  location?: string;
  action?: 'save' | 'update' | 'query' | 'reminder' | 'chat' | 'tool_call';
  sound_cue?: 'beep' | 'double_beep' | 'reminder_chime' | 'error_tone' | 'none';
  audioUrl?: string;
}

export interface ConversationState {
  activeSubject?: string | null;
  activeEntity?: string | null;
  activeLocation?: string | null;
  activeCategory?: string | null;
  activeProject?: string | null;
  activePerson?: string | null;
  lastCitedMemory?: CoreMemory | null;
  pendingQuestion?: string | null;
  pendingConfirmation?: {
    action: string;
    payload: any;
    prompt: string;
  } | null;
  recentTurns: ConversationTurn[];
}

export type PermissionLevel =
  | 0 // Conversar
  | 1 // Ler
  | 2 // Abrir
  | 3 // Alterar
  | 4 // Excluir
  | 5; // Ação Externa

export interface ToolDefinition {
  name: string;
  description: string;
  permissionLevel: PermissionLevel;
  requiresConfirmation: boolean;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface ToolCallRequest {
  toolName: string;
  arguments: Record<string, any>;
  callId?: string;
}

export interface ToolExecutionResult {
  success: boolean;
  data?: any;
  error?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
}

export type IntentResult =
  | { type: 'time_query'; raw: string }
  | { type: 'calculator'; expression: string; raw: string }
  | { type: 'item_query'; targetSubject: string; targetAttribute?: string; isFollowUp?: boolean; raw: string }
  | { type: 'history_query'; targetSubject: string; raw: string }
  | { type: 'graph_query'; rootEntity: string; raw: string }
  | { type: 'location_query'; targetLocation: string; raw: string }
  | { type: 'category_query'; targetCategory: string; raw: string }
  | { type: 'preference_save'; preferenceKey: string; preferenceValue: string; raw: string }
  | { type: 'preference_query'; raw: string }
  | { type: 'project_query'; projectTitle?: string; raw: string }
  | { type: 'idea_create'; title: string; content: string; raw: string }
  | { type: 'reminder_create'; content: string; reminderAt: string | null; recurrence?: string | null; raw: string }
  | { type: 'reminder_query'; raw: string }
  | { type: 'reminder_cancel'; targetContent?: string; targetId?: string; raw: string }
  | { type: 'statement_save'; parsed: Partial<CoreMemory>; raw: string }
  | { type: 'statement_update'; parsed: Partial<CoreMemory>; targetId?: string; raw: string }
  | { type: 'memory_delete'; targetSubject?: string; targetId?: string; raw: string }
  | { type: 'tool_request'; toolCall: ToolCallRequest; raw: string }
  | { type: 'confirmation_response'; confirmed: boolean; raw: string }
  | { type: 'chat'; raw: string };

export interface AgentOrchestratorInput {
  userId: string;
  message: string;
  context?: any;
  source?: 'voice' | 'chat';
  isConfirmed?: boolean;
}

export interface AgentOrchestratorOutput {
  text: string;
  answer?: string; // alias compatível com o frontend
  toolUsed?: string;
  toolResult?: {
    ok: boolean;
    tool: string;
    data?: any;
    error?: string;
  };
  memoryUpdated?: boolean;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  soundCue?: 'beep' | 'double_beep' | 'reminder_chime' | 'error_tone' | 'none';
  intent?: string;
  memories?: CoreMemory[];
  saved?: boolean;
  updated?: boolean;
  clarify?: boolean;
  options?: string[];
  reminder_at?: string | null;
  pendingConfirmation?: {
    action: string;
    payload: any;
    prompt: string;
  } | null;
  planId?: string;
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

export interface OrchestrationResult {
  answer: string;
  soundCue: 'beep' | 'double_beep' | 'reminder_chime' | 'error_tone' | 'none';
  intent: string;
  memories: CoreMemory[];
  saved?: boolean;
  updated?: boolean;
  clarify?: boolean;
  options?: string[];
  graph?: Record<string, any>;
  reminder_at?: string | null;
  audioBase64?: string;
  mimeType?: string;
  pendingConfirmation?: {
    action: string;
    payload: any;
    prompt: string;
  } | null;
  toolResult?: ToolExecutionResult;
}
