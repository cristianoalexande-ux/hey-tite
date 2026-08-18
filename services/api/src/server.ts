import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import { localStore } from './localStore.js';
import { associationScore, extractSubject, looksLikeQuestion, looksLikeReminder, looksLikeUpdate, memoryAgeDays, parseMemory, relativeDate, normalize } from './memoryEngine.js';

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const PORT = Number(process.env.PORT || 3333);
const USE_LOCAL = String(process.env.LOCAL_MODE || 'true') === 'true';
const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '').trim();
const AI_ENABLED = String(process.env.AI_MODE || 'auto').toLowerCase() !== 'off' && !!OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-5.6';
const AI_TIMEOUT_MS = Math.max(3000, Number(process.env.AI_TIMEOUT_MS || 15000));
let aiTemporarilyUnavailableUntil = 0;
let aiLastFailure: string | null = null;
const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY) : null;

app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '4mb' }));

type Req = express.Request & { userId?: string };
async function auth(req: Req, res: express.Response, next: express.NextFunction) {
  if (USE_LOCAL) { req.userId = 'local-user'; return next(); }
  if (!supabase) return res.status(503).json({ error: 'Supabase não configurado. Use LOCAL_MODE=true para teste local.' });
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ error: 'Não autenticado' });
  const { data, error } = await supabase.auth.getUser(h.slice(7));
  if (error || !data.user) return res.status(401).json({ error: 'Token inválido' });
  req.userId = data.user.id;
  next();
}

const allMemories = async (userId: string) => USE_LOCAL
  ? localStore.list(userId)
  : ((await supabase!.from('memories').select('*').eq('user_id', userId).eq('status', 'active')).data || []);

const score = (m: any, q: string) => associationScore(m, q);

function humanSubject(memory: any) {
  const raw = String(memory?.subject || memory?.title || memory?.content || '').trim();
  let subject = raw
    .replace(/^(?:eu\s+)?(?:deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|está|esta|fica|ficou|tinha|tenho|tava|estava)\s+/i, '')
    .replace(/^(?:a minha|o meu|minhas|meus|minha|meu|uma|um|a|o)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!subject || subject.length > 80) subject = String(memory?.title || 'isso').replace(/\s*\+\s*/g, ' ');
  return subject.charAt(0).toUpperCase() + subject.slice(1);
}

function possessiveFor(subject: string) {
  const q = normalize(subject);
  const feminine = /^(cnh|rg|cpf|coleira|carteira|mochila|correntinha|chave|chave reserva|garrafa|caixa|bolsa|mala|agenda|senha|documentacao|documentação|bicicleta|casa|moto|cnj|nota)/i;
  return feminine.test(q) ? 'Sua' : 'Seu';
}

function friendlyAnswer(memory: any) {
  const subject = humanSubject(memory).toLowerCase();
  if (memory?.location) {
    const location = String(memory.location).trim();
    const age = memoryAgeDays(memory);
    const base = `${possessiveFor(subject)} ${subject} está ${location}.`;
    if (age >= 7) {
      const unit = age === 1 ? 'dia' : 'dias';
      return `${base.slice(0, -1)} — você me contou isso há ${age} ${unit}.`;
    }
    return base;
  }
  return String(memory?.content || 'Lembro disso.').replace(/^./, c => c.toUpperCase());
}

function subjectKey(value: any) {
  return normalize(String(value?.subject || extractSubject(value?.content || ''))).trim().replace(/^(?:a minha|o meu|minhas|meus|minha|meu|uma|um|a|o)\s+/i, '');
}
function sameExactSubject(a: any, b: any) {
  const sa = subjectKey(a); const sb = subjectKey(b);
  return !!sa && !!sb && sa === sb;
}
function distinctLabel(memory: any) {
  const subject = humanSubject(memory);
  const location = memory?.location ? ` — ${memory.location}` : '';
  return `${subject}${location}`;
}
function memoryIntent(text: string) {
  const q = normalize(text);
  if (/^(oi|ola|olá|bom dia|boa tarde|boa noite|tudo bem|valeu|obrigado|obrigada|beleza|fechado|show|entendi|ok|ta bom|tá bom)\b/.test(q)) return false;
  return looksLikeUpdate(text) || /\b(deixei|guardei|coloquei|botei|pus|guarda|guarde|lembra disso|anota|registre|salva|salve)\b/i.test(text);
}
function chooseStyle(text: string) {
  const q = normalize(text);
  if (/\b(cade|onde|qual|e a|e o|e aquele|e aquela|mostra)\b/.test(q)) return 'direct';
  return 'natural';
}

async function openaiResponse(system: string, input: string, maxOutputTokens = 260) {
  if (!AI_ENABLED || Date.now() < aiTemporarilyUnavailableUntil) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_API_KEY}` },
      signal: controller.signal,
      body: JSON.stringify({
        model: OPENAI_MODEL,
        reasoning: { effort: process.env.AI_REASONING_EFFORT || 'low' },
        input: [
          { role: 'system', content: [{ type: 'input_text', text: system }] },
          { role: 'user', content: [{ type: 'input_text', text: input }] }
        ],
        max_output_tokens: maxOutputTokens
      })
    });
    if (!response.ok) {
      aiLastFailure = `HTTP ${response.status}`;
      if ([401, 403, 404, 429].includes(response.status)) aiTemporarilyUnavailableUntil = Date.now() + 30000;
      return null;
    }
    aiLastFailure = null;
    const data: any = await response.json();
    return String(data.output_text || '').trim() || null;
  } catch (error: any) {
    aiLastFailure = error?.name === 'AbortError' ? 'timeout' : 'network';
    aiTemporarilyUnavailableUntil = Date.now() + 10000;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function localChatReply(message: string, memories: any[]) {
  const q = normalize(message);
  if (/\b(oi|ola|olá|bom dia|boa tarde|boa noite)\b/.test(q)) return 'Oi. Tô por aqui. Manda.';
  if (/\b(obrigad|valeu|brigad)/.test(q)) return 'Tamo junto.';
  if (/o que voce lembra|o que voce sabe sobre mim/.test(q)) {
    if (!memories.length) return 'Ainda não guardei muita coisa. Me conta alguma coisa e eu lembro.';
    return `Lembro de ${Math.min(memories.length, 3)} coisa${memories.length === 1 ? '' : 's'} por aqui. Quer que eu te mostre?`;
  }
  return 'Posso conversar e lembrar das suas coisas. Quando eu não tiver contexto suficiente, me conta mais um detalhe que eu continuo daqui.';
}

async function aiReply(message: string, memories: any[], context: any[]) {
  const memoryPack = memories.slice(0, 12).map(m => ({ id:m.id, subject:m.subject, location:m.location, category:m.category, content:m.content, updated_at:m.updated_at, history: USE_LOCAL ? localStore.history('local-user', m.id).slice(0, 3) : [] }));
  const system = `Você é Hey Titi, um assistente pessoal brasileiro. Fale como um amigo prestativo, natural, rápido e humano. Seja direto em perguntas simples. Nunca diga "encontrei X memórias", "segundo seus registros" ou explique a mecânica interna. Use SOMENTE as memórias fornecidas para fatos pessoais; se não houver informação suficiente, diga que não sabe e peça o detalhe necessário. Pode usar um leve humor/sarcasmo de vez em quando, sem exagerar. Não invente localização, pessoas ou datas. Responda em português do Brasil.\n\nMemórias relevantes:\n${JSON.stringify(memoryPack)}\n\nContexto recente:\n${JSON.stringify(context.slice(-8))}`;
  return openaiResponse(system, message, 220);
}

app.get('/health', (_q: express.Request, r: express.Response) => r.json({ status: 'ok', mode: USE_LOCAL ? 'local' : 'supabase', ai: AI_ENABLED, model: AI_ENABLED ? OPENAI_MODEL : null, features: ['voice-client', 'tts-client', 'chat', 'associations', 'short-term-context', 'memory-update', 'memory-history', 'reminders', 'photo-memory', 'optional-ai-core'] }));
app.get('/api/ai/status', auth, (_req: express.Request, res: express.Response) => res.json({
  enabled: AI_ENABLED,
  configured: !!OPENAI_API_KEY,
  available: AI_ENABLED && Date.now() >= aiTemporarilyUnavailableUntil,
  model: AI_ENABLED ? OPENAI_MODEL : null,
  last_failure: aiLastFailure,
  fallback: true,
  note: AI_ENABLED ? 'IA externa opcional. Se a chave, modelo, rede ou limite falhar, o Titi continua em modo local sem quebrar.' : 'Modo local inteligente ativo. Configure OPENAI_API_KEY apenas se quiser respostas abertas de modelo de linguagem.'
}));

app.post('/api/memories', auth, async (req: Req, res: express.Response) => {
  const content = String(req.body.content || '').trim();
  const p = parseMemory(content);
  if (!p.content) return res.status(400).json({ error: 'Conteúdo vazio' });
  const reminderAt = req.body.reminder_at || (looksLikeReminder(content) ? relativeDate(content) : null);
  const data = { ...p, type: req.body.type || 'fact', source: req.body.source || 'text', source_media: req.body.source_media || null, status: 'active', supersedes: req.body.supersedes || null, event_date: req.body.event_date || null, reminder_at: reminderAt };
  if (USE_LOCAL) {
    const all = localStore.list(req.userId!);
    const same = all.filter((m: any) => sameExactSubject(m, p));
    if (same.length > 0 && data.type === 'fact') {
      const target = same[0];
      const updated = localStore.update(req.userId!, target.id, data);
      return res.status(200).json({ ...updated, updated: true });
    }
    return res.status(201).json({ ...localStore.create(req.userId!, data), updated: false });
  }
  const { subject: _subject, ...persisted } = data as any;
  const { data: row, error } = await supabase!.from('memories').insert({ user_id: req.userId, ...persisted }).select().single();
  if (error) return res.status(500).json({ error: error.message }); res.status(201).json(row);
});

app.get('/api/memories', auth, async (req: Req, res: express.Response) => res.json(await allMemories(req.userId!)));
app.get('/api/memories/:id', auth, async (req: Req, res) => {
  const id = String(req.params.id);
  if (USE_LOCAL) { const m = localStore.get(req.userId!, id); if (!m) return res.status(404).json({ error: 'Memória não encontrada' }); return res.json({ ...m, history: localStore.history(req.userId!, id) }); }
  const { data, error } = await supabase!.from('memories').select('*').eq('id', id).eq('user_id', req.userId).single();
  if (error) return res.status(404).json({ error: 'Memória não encontrada' }); res.json(data);
});
app.get('/api/memories/:id/history', auth, async (req: Req, res: express.Response) => res.json(USE_LOCAL ? localStore.history(req.userId!, String(req.params.id)) : []));

app.patch('/api/memories/:id', auth, async (req: Req, res) => {
  const id = String(req.params.id);
  if (USE_LOCAL) { const m = localStore.update(req.userId!, id, req.body); if (!m) return res.status(404).json({ error: 'Memória não encontrada' }); return res.json(m); }
  const { data, error } = await supabase!.from('memories').update({ ...req.body, updated_at: new Date().toISOString() }).eq('id', id).eq('user_id', req.userId).select().single();
  if (error) return res.status(500).json({ error: error.message }); res.json(data);
});
app.delete('/api/memories/:id', auth, async (req: Req, res) => {
  const id = String(req.params.id);
  if (USE_LOCAL) return localStore.remove(req.userId!, id) ? res.status(204).send() : res.status(404).json({ error: 'Memória não encontrada' });
  const { error } = await supabase!.from('memories').update({ status:'archived', updated_at:new Date().toISOString() }).eq('id', id).eq('user_id', req.userId); if (error) return res.status(500).json({ error: error.message }); res.status(204).send();
});

app.post('/api/search', auth, async (req: Req, res: express.Response) => {
  const q = String(req.body.query || '').trim(); if (!q) return res.json({ query: q, count: 0, memories: [] });
  const ranked = (await allMemories(req.userId!)).map((m: any) => ({ ...m, association_score: score(m, q) })).filter((m: any) => m.association_score > 0).sort((a: any, b: any) => b.association_score - a.association_score);
  res.json({ query: q, count: ranked.length, memories: ranked.slice(0, 50) });
});
app.get('/api/reminders', auth, async (req: Req, res: express.Response) => {
  const data = USE_LOCAL ? localStore.reminders(req.userId!) : (await allMemories(req.userId!)).filter((m: any) => m.reminder_at && new Date(m.reminder_at).getTime() >= Date.now()).sort((a: any, b: any) => new Date(a.reminder_at).getTime() - new Date(b.reminder_at).getTime());
  res.json(data);
});

app.post('/api/chat', auth, async (req: Req, res) => {
  const q = String(req.body.message || '').trim();
  if (!q) return res.status(400).json({ error: 'Mensagem vazia' });
  const context = Array.isArray(req.body.context) ? req.body.context.map((x: any) => ({ role: String(x?.role || ''), text: String(x?.text || '') })).slice(-8) : (USE_LOCAL ? localStore.conversation(req.userId!, 8) : []);
  if (USE_LOCAL) localStore.addConversation(req.userId!, 'user', q);
  const all = await allMemories(req.userId!);

  if (looksLikeReminder(q)) {
    const m = parseMemory(q); const reminderAt = relativeDate(q);
    const saved = USE_LOCAL ? localStore.create(req.userId!, { ...m, type: 'reminder', reminder_at: reminderAt, source: 'chat', status: 'active', source_media: null, supersedes: null, event_date: reminderAt }) : null;
    const when = reminderAt ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(reminderAt)) : 'quando você definir';
    const answer = `Fechado. Eu te lembro${reminderAt ? ` ${when}` : ''}.`;
    if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', answer);
    return res.json({ answer, memories: saved ? [saved] : [], intent:'reminder', reminder_at: reminderAt });
  }

  if (memoryIntent(q)) {
    const p = parseMemory(q);
    const same = all.filter((m: any) => sameExactSubject(m, p)).sort((a:any,b:any)=>new Date(b.updated_at).getTime()-new Date(a.updated_at).getTime());
    let saved: any = null;
    if (USE_LOCAL && same.length >= 1) saved = localStore.update(req.userId!, same[0].id, { ...p, type:'fact', source:'chat', source_media:null, status:'active', reminder_at:null });
    else if (USE_LOCAL) saved = localStore.create(req.userId!, { ...p, type:'fact', source:'chat', source_media:null, status:'active', supersedes:null, event_date:null, reminder_at:null });
    if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', '');
    return res.json({ answer:'', memories:saved?[saved]:[], intent:'statement', saved:true, updated:!!same.length, acknowledge:'beep' });
  }

  const userTextContext = context.filter((x:any)=>x.role==='user').map((x:any)=>x.text).slice(-4);
  const assistantTextContext = context.filter((x:any)=>x.role==='titi').map((x:any)=>x.text).slice(-2);
  const contextualQuery = [q, ...userTextContext, ...assistantTextContext].join(' ');
  const ranked = all.map((m:any)=>({ ...m, association_score:score(m, contextualQuery) })).filter((m:any)=>m.association_score>0).sort((a:any,b:any)=>b.association_score-a.association_score);

  if (!looksLikeQuestion(q)) {
    const ai = await aiReply(q, ranked.slice(0,8), context);
    const answer = ai || localChatReply(q, ranked.slice(0, 8));
    if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', answer);
    return res.json({ answer, memories:ranked.slice(0,3), intent:'chat' });
  }

  if (!ranked.length) {
    const ai = await aiReply(q, [], context);
    const answer = ai || (looksLikeQuestion(q) ? 'Ainda não lembro disso. Me conta e eu guardo.' : localChatReply(q, []));
    if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', answer);
    return res.json({ answer, memories:[], intent:'question' });
  }

  const top = ranked[0];
  const sameName = ranked.filter((m:any)=>m !== top && sameExactSubject(m, top));
  if (sameName.length > 0) {
    const choices = [top, ...sameName].slice(0, 3).map(distinctLabel);
    const answer = `Qual deles? ${[...new Set(choices)].join(' ou ')}?`;
    if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', answer);
    return res.json({ answer, memories:[top, ...sameName].slice(0,3), intent:'clarify' });
  }

  let answer = friendlyAnswer(top);
  if (normalize(q).includes('o que sabe') || normalize(q).includes('sobre ')) {
    const related = ranked.slice(0, 8);
    const ai = await aiReply(q, related, context);
    if (ai) answer = ai;
  }
  if (USE_LOCAL) localStore.addConversation(req.userId!, 'titi', answer);
  res.json({ answer, memories:[top], intent:'question', style:chooseStyle(q) });
});

app.post('/api/memories/photo', auth, upload.single('photo'), async (req: Req, res: express.Response) => {
  if (!req.file) return res.status(400).json({ error: 'Foto não enviada' });
  const description = String(req.body.description || '').trim();
  if (!description && AI_ENABLED) {
    const base64 = req.file.buffer.toString('base64');
    const mime = req.file.mimetype || 'image/jpeg';
    const visionPrompt = 'Analise esta foto para um aplicativo de memória pessoal. Retorne uma descrição curta em português do Brasil do que a pessoa provavelmente gostaria de lembrar, sem inventar detalhes. Se houver um objeto/local identificável, destaque isso.';
    try {
      const response = await fetch('https://api.openai.com/v1/responses', {
        method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${OPENAI_API_KEY}`},
        body:JSON.stringify({ model:OPENAI_MODEL, input:[{role:'user',content:[{type:'input_text',text:visionPrompt},{type:'input_image',image_url:`data:${mime};base64,${base64}`}]}], max_output_tokens:180 })
      });
      if (response.ok) { const data:any=await response.json(); const aiDesc=String(data.output_text||'').trim(); if(aiDesc) return res.status(201).json({ needs_confirmation:true, suggestion:aiDesc, filename:req.file.originalname }); }
    } catch {}
  }
  if (!description) return res.status(200).json({ needs_description:true, filename:req.file.originalname, mime:req.file.mimetype, size:req.file.size, message:'Foto recebida. Diga o que você quer que eu lembre sobre ela.' });
  const saved = USE_LOCAL ? localStore.create(req.userId!, { ...parseMemory(description), type:'visual', source:'photo', source_media:req.file.originalname, status:'active', supersedes:null, event_date:null, reminder_at:null }) : null;
  res.status(201).json({ memory:saved, answer:'Entendi.' });
});

app.post('/api/memories/voice', auth, upload.single('audio'), async (req: Req, res: express.Response) => {
  if (!req.file) return res.status(400).json({ error:'Áudio não enviado' });
  res.status(200).json({ provider_ready:!!OPENAI_API_KEY, client_side:true, message:'Captura de voz principal feita pelo navegador. O backend está preparado para uma futura transcrição remota.' });
});

app.use((_req,res)=>res.status(404).json({error:'Rota não encontrada'}));
app.use((err:any,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{ console.error('API error:',err); if(err instanceof multer.MulterError)return res.status(400).json({error:err.message}); return res.status(500).json({error:'Erro interno do servidor'}); });

const server = app.listen(PORT,'127.0.0.1',()=>console.log(`HEY TITI API em http://localhost:${PORT} | modo ${USE_LOCAL ? 'LOCAL' : 'SUPABASE'} | IA ${AI_ENABLED ? 'ON' : 'LOCAL'}`));
server.on('error',(err:any)=>{ console.error(`Falha ao iniciar a API na porta ${PORT}:`,err?.code||err?.message||err); process.exitCode=1; });
