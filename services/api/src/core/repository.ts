import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CoreMemory, MemoryHistoryEntry, UserPreferences } from './types.js';
import { DEFAULT_USER_PREFERENCES } from './personalityEngine.js';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface MemoryRepository {
  list(userId: string): Promise<CoreMemory[]>;
  get(userId: string, id: string): Promise<CoreMemory | null>;
  create(userId: string, memory: Partial<CoreMemory>): Promise<CoreMemory>;
  update(userId: string, id: string, updates: Partial<CoreMemory>): Promise<CoreMemory | null>;
  delete(userId: string, id: string): Promise<boolean>;
  clear(userId: string): Promise<void>;
  getHistory(userId: string, memoryId?: string): Promise<MemoryHistoryEntry[]>;
  getPreferences(userId: string): Promise<UserPreferences>;
  updatePreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences>;
}

interface LocalDB {
  memories: CoreMemory[];
  history: (MemoryHistoryEntry & { userId: string; memoryId: string })[];
  preferences: Record<string, UserPreferences>;
  conversation: any[];
}

export class LocalMemoryRepository implements MemoryRepository {
  private filePath: string;

  constructor(filePath?: string) {
    this.filePath = path.resolve(filePath || process.env.LOCAL_DB_FILE || 'services/api/data/hey-titi.json');
  }

  private ensure() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      const initial: LocalDB = { memories: [], history: [], preferences: {}, conversation: [] };
      fs.writeFileSync(this.filePath, JSON.stringify(initial, null, 2));
    }
  }

  private read(): LocalDB {
    this.ensure();
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return { memories: [], history: [], preferences: {}, conversation: [], ...raw };
    } catch {
      return { memories: [], history: [], preferences: {}, conversation: [] };
    }
  }

  private write(db: LocalDB) {
    this.ensure();
    const tempFile = `${this.filePath}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(db, null, 2));
    fs.renameSync(tempFile, this.filePath);
  }

  async list(userId: string): Promise<CoreMemory[]> {
    const db = this.read();
    return db.memories
      .filter(m => m.user_id === userId && m.status === 'active')
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }

  async get(userId: string, id: string): Promise<CoreMemory | null> {
    const db = this.read();
    return db.memories.find(m => m.user_id === userId && m.id === id) || null;
  }

  async create(userId: string, data: Partial<CoreMemory>): Promise<CoreMemory> {
    const db = this.read();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    const mem: CoreMemory = {
      id,
      user_id: userId,
      subject: data.subject || data.title || 'Novo item',
      title: data.title || data.subject || 'Novo item',
      content: data.content || '',
      type: data.type || 'object',
      category: data.category || 'objeto',
      location: data.location || null,
      previous_locations: data.previous_locations || [],
      attributes: data.attributes || {},
      entities: data.entities || [],
      aliases: data.aliases || [],
      relations: data.relations || [],
      history: [
        {
          id: crypto.randomUUID(),
          action: 'create',
          new_location: data.location || null,
          timestamp: now,
          details: 'Memória criada no Titi'
        }
      ],
      reminder_at: data.reminder_at || null,
      observed_at: data.observed_at || now,
      created_at: now,
      updated_at: now,
      confidence: data.confidence || 'high',
      source: data.source || 'chat',
      source_media: data.source_media || null,
      status: 'active',
      supersedes: data.supersedes || null
    };

    db.memories.push(mem);
    this.write(db);
    return mem;
  }

  async update(userId: string, id: string, updates: Partial<CoreMemory>): Promise<CoreMemory | null> {
    const db = this.read();
    const idx = db.memories.findIndex(m => m.user_id === userId && m.id === id);
    if (idx === -1) return null;

    const existing = db.memories[idx];
    const now = new Date().toISOString();
    const prevLocations = [...(existing.previous_locations || [])];

    // Se mudou de local, preserva histórico
    if (updates.location && updates.location !== existing.location && existing.location) {
      if (!prevLocations.includes(existing.location)) {
        prevLocations.push(existing.location);
      }
    }

    const historyEntry: MemoryHistoryEntry = {
      id: crypto.randomUUID(),
      action: updates.location !== existing.location ? 'relocate' : 'update',
      previous_location: existing.location,
      new_location: updates.location || existing.location,
      timestamp: now,
      details: 'Memória atualizada'
    };

    const updated: CoreMemory = {
      ...existing,
      ...updates,
      previous_locations: prevLocations,
      history: [...(existing.history || []), historyEntry],
      updated_at: now
    };

    db.memories[idx] = updated;
    this.write(db);
    return updated;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const db = this.read();
    const before = db.memories.length;
    db.memories = db.memories.filter(m => !(m.user_id === userId && m.id === id));
    if (db.memories.length !== before) {
      this.write(db);
      return true;
    }
    return false;
  }

  async clear(userId: string): Promise<void> {
    const db = this.read();
    db.memories = db.memories.filter(m => m.user_id !== userId);
    db.history = db.history.filter(h => h.userId !== userId);
    this.write(db);
  }

  async getHistory(userId: string, memoryId?: string): Promise<MemoryHistoryEntry[]> {
    const db = this.read();
    const memories = db.memories.filter(m => m.user_id === userId);
    const historyList: MemoryHistoryEntry[] = [];

    for (const m of memories) {
      if (memoryId && m.id !== memoryId) continue;
      for (const h of m.history || []) {
        historyList.push(h);
      }
    }

    return historyList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const db = this.read();
    return db.preferences[userId] || { ...DEFAULT_USER_PREFERENCES };
  }

  async updatePreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const db = this.read();
    const current = db.preferences[userId] || { ...DEFAULT_USER_PREFERENCES };
    const updated = { ...current, ...prefs };
    db.preferences[userId] = updated;
    this.write(db);
    return updated;
  }
}

export class SupabaseMemoryRepository implements MemoryRepository {
  private client: SupabaseClient;

  constructor(supabaseUrl: string, supabaseKey: string) {
    this.client = createClient(supabaseUrl, supabaseKey);
  }

  async list(userId: string): Promise<CoreMemory[]> {
    const { data, error } = await this.client
      .from('memories')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false });

    if (error || !data) return [];
    return data as CoreMemory[];
  }

  async get(userId: string, id: string): Promise<CoreMemory | null> {
    const { data, error } = await this.client
      .from('memories')
      .select('*')
      .eq('user_id', userId)
      .eq('id', id)
      .single();

    if (error || !data) return null;
    return data as CoreMemory;
  }

  async create(userId: string, memory: Partial<CoreMemory>): Promise<CoreMemory> {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    const mem: CoreMemory = {
      id,
      user_id: userId,
      subject: memory.subject || memory.title || 'Novo item',
      title: memory.title || memory.subject || 'Novo item',
      content: memory.content || '',
      type: memory.type || 'object',
      category: memory.category || 'objeto',
      location: memory.location || null,
      previous_locations: memory.previous_locations || [],
      attributes: memory.attributes || {},
      entities: memory.entities || [],
      aliases: memory.aliases || [],
      relations: memory.relations || [],
      history: [
        {
          id: crypto.randomUUID(),
          action: 'create',
          new_location: memory.location || null,
          timestamp: now,
          details: 'Memória criada no Titi'
        }
      ],
      reminder_at: memory.reminder_at || null,
      observed_at: memory.observed_at || now,
      created_at: now,
      updated_at: now,
      confidence: memory.confidence || 'high',
      source: memory.source || 'chat',
      source_media: memory.source_media || null,
      status: 'active',
      supersedes: memory.supersedes || null
    };

    await this.client.from('memories').insert(mem);
    return mem;
  }

  async update(userId: string, id: string, updates: Partial<CoreMemory>): Promise<CoreMemory | null> {
    const existing = await this.get(userId, id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const prevLocations = [...(existing.previous_locations || [])];

    if (updates.location && updates.location !== existing.location && existing.location) {
      if (!prevLocations.includes(existing.location)) {
        prevLocations.push(existing.location);
      }
    }

    const historyEntry: MemoryHistoryEntry = {
      id: crypto.randomUUID(),
      action: updates.location !== existing.location ? 'relocate' : 'update',
      previous_location: existing.location,
      new_location: updates.location || existing.location,
      timestamp: now,
      details: 'Memória atualizada'
    };

    const updated: CoreMemory = {
      ...existing,
      ...updates,
      previous_locations: prevLocations,
      history: [...(existing.history || []), historyEntry],
      updated_at: now
    };

    await this.client.from('memories').update(updated).eq('id', id).eq('user_id', userId);
    return updated;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const { error } = await this.client.from('memories').delete().eq('id', id).eq('user_id', userId);
    return !error;
  }

  async clear(userId: string): Promise<void> {
    await this.client.from('memories').delete().eq('user_id', userId);
  }

  async getHistory(userId: string, memoryId?: string): Promise<MemoryHistoryEntry[]> {
    const memories = await this.list(userId);
    const historyList: MemoryHistoryEntry[] = [];
    for (const m of memories) {
      if (memoryId && m.id !== memoryId) continue;
      for (const h of m.history || []) {
        historyList.push(h);
      }
    }
    return historyList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const { data } = await this.client.from('user_preferences').select('*').eq('user_id', userId).single();
    return data ? (data.preferences as UserPreferences) : { ...DEFAULT_USER_PREFERENCES };
  }

  async updatePreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const current = await this.getPreferences(userId);
    const updated = { ...current, ...prefs };
    await this.client.from('user_preferences').upsert({ user_id: userId, preferences: updated, updated_at: new Date().toISOString() });
    return updated;
  }
}
