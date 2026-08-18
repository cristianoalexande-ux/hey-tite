import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type LocalMemory = {
  id: string;
  user_id: string;
  type: string;
  title: string;
  content: string;
  subject?: string | null;
  category?: string | null;
  entities: string[];
  location: string | null;
  previous_locations?: string[];
  context: string | null;
  purpose: string | null;
  value: number | null;
  event_date: string | null;
  source: string;
  source_media: string | null;
  confidence: string;
  status: string;
  supersedes: string | null;
  reminder_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type MemoryHistoryItem = {
  id: string;
  user_id: string;
  memory_id: string;
  action: 'create' | 'update' | 'archive' | 'relocate';
  previous_location?: string | null;
  new_location?: string | null;
  previous_data: any;
  new_data: any;
  created_at: string;
};

type DB = {
  memories: LocalMemory[];
  history: MemoryHistoryItem[];
  users: any[];
  conversation: any[];
};

const file = path.resolve(process.env.LOCAL_DB_FILE || 'services/api/data/hey-titi.json');

function ensure() {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify({ memories: [], history: [], users: [], conversation: [] }, null, 2));
  }
}

function read(): DB {
  ensure();
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { memories: [], history: [], users: [], conversation: [], ...raw };
  } catch {
    return { memories: [], history: [], users: [], conversation: [] };
  }
}

function write(db: DB) {
  ensure();
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

function rankLatest(items: LocalMemory[]) {
  return items.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export const localStore = {
  list(user_id: string) {
    return rankLatest(read().memories.filter(m => m.user_id === user_id && m.status === 'active'));
  },

  get(user_id: string, id: string) {
    return read().memories.find(m => m.user_id === user_id && m.id === id);
  },

  findBySubject(user_id: string, subject: string) {
    const list = this.list(user_id);
    const s = subject.toLowerCase().trim();
    return list.find(m => (m.subject || m.title).toLowerCase().trim() === s);
  },

  create(user_id: string, data: Partial<LocalMemory>) {
    const db = read();
    const now = new Date().toISOString();
    const m: LocalMemory = {
      id: crypto.randomUUID(),
      user_id,
      type: data.type || 'fact',
      title: data.title || 'Nova memória',
      content: data.content || '',
      subject: data.subject || null,
      category: data.category || 'objeto',
      entities: data.entities || [],
      location: data.location || null,
      previous_locations: [],
      context: data.context || null,
      purpose: data.purpose || null,
      value: data.value || null,
      event_date: data.event_date || null,
      source: data.source || 'chat',
      source_media: data.source_media || null,
      confidence: data.confidence || 'high',
      status: 'active',
      supersedes: data.supersedes || null,
      reminder_at: data.reminder_at || null,
      created_at: now,
      updated_at: now
    };

    db.memories.push(m);
    db.history.push({
      id: crypto.randomUUID(),
      user_id,
      memory_id: m.id,
      action: 'create',
      previous_location: null,
      new_location: m.location,
      previous_data: null,
      new_data: m,
      created_at: now
    });
    write(db);
    return m;
  },

  update(user_id: string, id: string, patch: Partial<LocalMemory>) {
    const db = read();
    const i = db.memories.findIndex(m => m.user_id === user_id && m.id === id);
    if (i < 0) return null;
    const old = db.memories[i];
    const now = new Date().toISOString();

    const previousLocations = [...(old.previous_locations || [])];
    if (old.location && patch.location && old.location !== patch.location) {
      if (!previousLocations.includes(old.location)) {
        previousLocations.push(old.location);
      }
    }

    const next: LocalMemory = {
      ...old,
      ...patch,
      previous_locations: previousLocations,
      updated_at: now
    };

    db.memories[i] = next;
    db.history.push({
      id: crypto.randomUUID(),
      user_id,
      memory_id: id,
      action: old.location !== patch.location ? 'relocate' : 'update',
      previous_location: old.location,
      new_location: patch.location || old.location,
      previous_data: old,
      new_data: next,
      created_at: now
    });
    write(db);
    return next;
  },

  remove(user_id: string, id: string) {
    const db = read();
    const i = db.memories.findIndex(m => m.user_id === user_id && m.id === id);
    if (i < 0) return false;
    const now = new Date().toISOString();
    db.memories[i] = { ...db.memories[i], status: 'archived', updated_at: now };
    db.history.push({
      id: crypto.randomUUID(),
      user_id,
      memory_id: id,
      action: 'archive',
      previous_location: db.memories[i].location,
      new_location: null,
      previous_data: null,
      new_data: db.memories[i],
      created_at: now
    });
    write(db);
    return true;
  },

  history(user_id: string, id?: string) {
    const all = read().history.filter(h => h.user_id === user_id);
    if (id) {
      return all.filter(h => h.memory_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  reminders(user_id: string) {
    const now = Date.now();
    return this.list(user_id)
      .filter(m => m.reminder_at && new Date(m.reminder_at).getTime() >= now)
      .sort((a, b) => new Date(a.reminder_at!).getTime() - new Date(b.reminder_at!).getTime());
  },

  conversation(user_id: string, limit = 20) {
    return read().conversation
      .filter(x => x.user_id === user_id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(-limit);
  },

  addConversation(user_id: string, role: 'user' | 'titi', text: string, metadata?: any) {
    const db = read();
    db.conversation.push({
      id: crypto.randomUUID(),
      user_id,
      role,
      text,
      metadata: metadata || null,
      created_at: new Date().toISOString()
    });
    if (db.conversation.length > 500) db.conversation = db.conversation.slice(-500);
    write(db);
  },

  clearConversation(user_id: string) {
    const db = read();
    db.conversation = db.conversation.filter(c => c.user_id !== user_id);
    write(db);
  },

  hardDelete(user_id: string, id: string) {
    const db = read();
    db.memories = db.memories.filter(m => !(m.user_id === user_id && m.id === id));
    db.history = db.history.filter(h => !(h.user_id === user_id && h.memory_id === id));
    write(db);
    return true;
  },

  clear(user_id: string) {
    const db = read();
    db.memories = db.memories.filter(m => m.user_id !== user_id);
    db.history = db.history.filter(h => h.user_id !== user_id);
    db.conversation = db.conversation.filter(c => c.user_id !== user_id);
    write(db);
  }
};
