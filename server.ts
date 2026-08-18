import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import { config, isGeminiConfigured, isElevenLabsConfigured, isVoiceIdConfigured } from './services/api/src/config.js';
import { localStore } from './services/api/src/localStore.js';
import { LocalMemoryRepository, SupabaseMemoryRepository } from './services/api/src/core/repository.js';
import { TitiCoreOrchestrator } from './services/api/src/core/orchestrator.js';
import { AgentOrchestrator } from './services/api/src/core/agentOrchestrator.js';
import { GeminiAIProvider } from './services/api/src/core/aiProvider.js';
import { globalContextEngine } from './services/api/src/core/contextEngine.js';
import { buildLifeGraph, queryGraph } from './services/api/src/core/graphEngine.js';
import { CoreMemory } from './services/api/src/core/types.js';
import { parseStatementToMemory } from './services/api/src/core/intentEngine.js';
import { VoiceEngine, cleanTextForSpeech } from './services/api/src/core/voiceEngine.js';
import { globalElevenLabsService } from './services/api/src/core/elevenLabsService.js';
import { globalToolRegistry } from './services/api/src/core/toolRegistry.js';
import { globalPersonalityEngine } from './services/api/src/core/personalityEngine.js';
import { AI_TEXT_MODEL, AI_VOICE_MODEL, NEURAL_VOICES, DEFAULT_VOICE } from './services/api/src/core/constants.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.server.maxUploadSizeBytes } });
  const PORT = config.server.port;
  const USE_LOCAL = config.server.localMode;
  const GEMINI_API_KEY = config.gemini.apiKey;
  const AI_ENABLED = config.gemini.isConfigured;

  const repository = (config.supabase.url && config.supabase.serviceRoleKey && !USE_LOCAL)
    ? new SupabaseMemoryRepository(config.supabase.url, config.supabase.serviceRoleKey)
    : new LocalMemoryRepository();

  const aiProvider = new GeminiAIProvider(GEMINI_API_KEY);
  const voiceEngine = new VoiceEngine(GEMINI_API_KEY, globalElevenLabsService);
  const agentOrchestrator = new AgentOrchestrator(
    repository,
    globalContextEngine,
    globalToolRegistry,
    aiProvider,
    globalPersonalityEngine,
    voiceEngine
  );
  const orchestrator = new TitiCoreOrchestrator(
    repository,
    globalContextEngine,
    aiProvider,
    globalPersonalityEngine,
    voiceEngine,
    globalToolRegistry
  );

  const supabase = config.supabase.url && config.supabase.serviceRoleKey
    ? createClient(config.supabase.url, config.supabase.serviceRoleKey)
    : null;

  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  // Auth middleware
  type Req = express.Request & { userId?: string };
  async function auth(req: Req, res: express.Response, next: express.NextFunction) {
    if (USE_LOCAL) {
      req.userId = 'local-user';
      return next();
    }
    if (!supabase) return res.status(503).json({ error: 'Supabase não configurado. Use LOCAL_MODE=true para teste local.' });
    const h = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) return res.status(401).json({ error: 'Não autenticado' });
    const { data, error } = await supabase.auth.getUser(h.slice(7));
    if (error || !data.user) return res.status(401).json({ error: 'Token inválido' });
    req.userId = data.user.id;
    next();
  }

  // Health check routes
  const healthHandler = (_q: express.Request, r: express.Response) => {
    const isElevenLabs = voiceEngine.isElevenLabsConfigured();
    const isGemini = AI_ENABLED;
    const isVoiceId = isVoiceIdConfigured();
    const isMemory = true;

    r.json({
      ok: true,
      status: 'ok',
      geminiConfigured: isGemini,
      elevenLabsConfigured: isElevenLabs,
      voiceIdConfigured: isVoiceId,
      memoryConfigured: isMemory,
      gemini: isGemini,
      elevenlabs: isElevenLabs,
      sttConfigured: isElevenLabs,
      ttsConfigured: isElevenLabs || isGemini,
      mode: USE_LOCAL ? 'local' : 'supabase',
      model: isGemini ? AI_TEXT_MODEL : 'local-core',
      voiceModel: isElevenLabs
        ? config.elevenLabs.ttsModel
        : (isGemini ? AI_VOICE_MODEL : 'browser-speech'),
      features: [
        'elevenlabs-tts-primary',
        'elevenlabs-scribe-stt',
        'gemini-neural-fallback',
        'titi-agent-v12-orchestrator',
        'adaptive-personality-engine',
        'truth-memory-engine',
        'context-conversation-state',
        'tool-registry-permissions',
        'transparency-hub',
        'life-graph-engine',
        'meu-mundo-explorer',
        'titi-inbox',
        'reminders-engine',
        'bip-audio-cues'
      ]
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.get('/api/ai/status', auth, (_req: express.Request, res: express.Response) => {
    const isElevenLabs = voiceEngine.isElevenLabsConfigured();
    res.json({
      enabled: AI_ENABLED || isElevenLabs,
      configured: AI_ENABLED || isElevenLabs,
      available: true,
      gemini: AI_ENABLED,
      elevenlabs: isElevenLabs,
      model: AI_ENABLED ? AI_TEXT_MODEL : 'local-core',
      voiceModel: isElevenLabs
        ? (process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5')
        : (AI_ENABLED ? AI_VOICE_MODEL : 'browser-speech'),
      sttProvider: isElevenLabs ? 'elevenlabs-scribe' : 'browser-webkit',
      ttsProvider: isElevenLabs ? 'elevenlabs' : (AI_ENABLED ? 'gemini-neural' : 'browser-speech'),
      neuralVoices: NEURAL_VOICES,
      note: isElevenLabs
        ? 'ElevenLabs ativo como provedor principal de voz e transcrição com alta fidelidade.'
        : (AI_ENABLED
            ? 'Inteligência Artificial Gemini conectada com vozes neurais brasileiras e respostas naturais.'
            : 'Motor Titi Core rodando localmente (100% offline, privado, rápido e seguro).')
    });
  });

  // User Preferences
  app.get('/api/preferences', auth, async (req: Req, res: express.Response) => {
    const prefs = await repository.getPreferences(req.userId!);
    res.json(prefs);
  });

  app.put('/api/preferences', auth, async (req: Req, res: express.Response) => {
    const updated = await repository.updatePreferences(req.userId!, req.body);
    res.json(updated);
  });

  // Voices List handler - Combines ElevenLabs real voices + preset candidate voices
  const listVoicesHandler = async (req: Req, res: express.Response) => {
    const prefs = await repository.getPreferences(req.userId!);
    const customVoice = prefs?.customVoice;
    const isElevenLabs = voiceEngine.isElevenLabsConfigured();

    let remoteVoices: any[] = [];
    if (isElevenLabs) {
      remoteVoices = await voiceEngine.getElevenLabsService().listVoices();
    }

    const presetVoices = NEURAL_VOICES.map(v => ({
      id: v.id,
      name: v.name,
      lang: v.lang,
      gender: v.gender,
      description: v.desc,
      category: 'preset',
      isCustom: false,
      provider: 'gemini' as const,
      isActive: prefs?.voice === v.id
    }));

    const voicesList: any[] = [];

    // Se ElevenLabs estiver configurado, adiciona as vozes reais
    if (remoteVoices.length > 0) {
      voicesList.push(
        ...remoteVoices.map(rv => ({
          ...rv,
          isActive: prefs?.voice === rv.id
        }))
      );
    }

    // Adiciona presets integrados
    voicesList.push(...presetVoices);

    // Adiciona voz personalizada se existir
    if (customVoice && (customVoice.sampleData || customVoice.isCloned)) {
      voicesList.push({
        id: 'custom',
        name: customVoice.name || 'Minha Voz (Personalizada)',
        description: 'Voz personalizada com parâmetros do seu microfone',
        lang: 'pt-BR',
        gender: 'custom',
        category: 'cloned',
        isCustom: true,
        provider: 'custom',
        isActive: prefs?.voice === 'custom'
      });
    }

    res.json({
      activeVoice: prefs?.voice || (isElevenLabs ? globalElevenLabsService.getDefaultVoiceId() : DEFAULT_VOICE),
      provider: isElevenLabs ? 'elevenlabs' : (AI_ENABLED ? 'gemini' : 'browser'),
      isElevenLabsConfigured: isElevenLabs,
      customVoiceConfigured: !!(customVoice?.sampleData || customVoice?.isCloned),
      voices: voicesList
    });
  };

  app.get('/api/voice/voices', auth, listVoicesHandler);
  app.get('/api/voices', auth, listVoicesHandler);

  // Custom Voice creation / recording upload endpoint
  app.post('/api/voices/custom', auth, async (req: Req, res: express.Response) => {
    const { sampleData, name, pitch, speed, baseVoice } = req.body;
    const currentPrefs = await repository.getPreferences(req.userId!);

    const customVoiceProfile = {
      sampleData: sampleData || currentPrefs?.customVoice?.sampleData,
      name: name || 'Minha Voz',
      pitch: typeof pitch === 'number' ? pitch : 1.0,
      speed: typeof speed === 'number' ? speed : 1.0,
      baseVoice: baseVoice || 'Achird',
      isCloned: true,
      createdAt: new Date().toISOString()
    };

    const updated = await repository.updatePreferences(req.userId!, {
      ...currentPrefs,
      voice: 'custom',
      customVoice: customVoiceProfile
    });

    res.json({
      success: true,
      message: 'Voz personalizada configurada e definida como padrão!',
      preferences: updated
    });
  });

  // Test voice sample generation endpoint
  app.post('/api/voices/test', auth, async (req: Req, res: express.Response) => {
    const voiceId = String(req.body.voice || DEFAULT_VOICE);
    const speed = typeof req.body.speed === 'number' ? req.body.speed : 1.0;
    const customText = req.body.text || 'Olá! Eu sou o Titi, seu segundo cérebro. Como posso te ajudar hoje?';
    const clean = cleanTextForSpeech(customText);

    const actualVoice = voiceId === 'custom' ? (req.body.baseVoice || 'Achird') : voiceId;
    const result = await voiceEngine.synthesize(clean, actualVoice, { speed });

    if (result) {
      return res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        cleanText: clean,
        isNeural: true,
        provider: result.provider,
        voice: voiceId,
        voiceId: result.voiceId
      });
    }

    res.json({
      audioBase64: null,
      cleanText: clean,
      isNeural: false,
      provider: 'browser',
      voice: voiceId,
      message: 'Fallback para síntese de voz local.'
    });
  });

  // Voice Synthesis endpoint (ElevenLabs Primary + Gemini Fallback)
  app.post('/api/voice/synthesize', auth, async (req: Req, res: express.Response) => {
    const rawText = String(req.body.text || '').trim();
    const prefs = await repository.getPreferences(req.userId!);
    let voiceName = String(req.body.voice || prefs?.voice || DEFAULT_VOICE).trim();
    const speed = typeof req.body.speed === 'number' ? req.body.speed : (typeof req.body.rate === 'number' ? req.body.rate : (prefs?.speed || 1.0));

    if (voiceName === 'custom') {
      voiceName = prefs?.customVoice?.baseVoice || 'Achird';
    }

    if (!rawText) return res.status(400).json({ error: 'Texto não informado' });

    const clean = cleanTextForSpeech(rawText);
    if (!clean) return res.status(400).json({ error: 'Texto limpo vazio' });

    const result = await voiceEngine.synthesize(clean, voiceName, { speed });
    if (result) {
      return res.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        cleanText: clean,
        isNeural: true,
        provider: result.provider,
        voiceId: result.voiceId
      });
    }

    res.json({
      audioBase64: null,
      cleanText: clean,
      isNeural: false,
      provider: 'browser',
      message: 'Fallback para síntese Web Speech local no cliente.'
    });
  });

  // STT Voice Transcription endpoint (ElevenLabs Scribe STT Primary)
  app.post('/api/voice/transcribe', auth, upload.single('file'), async (req: Req, res: express.Response) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({
        ok: false,
        error: 'NO_FILE_PROVIDED',
        message: 'Nenhum arquivo de áudio foi enviado.'
      });
    }

    // 1. Tenta ElevenLabs Scribe STT
    if (voiceEngine.isElevenLabsConfigured()) {
      const mime = file.mimetype || 'audio/webm';
      const transcribeResult = await voiceEngine.getElevenLabsService().transcribe(
        file.buffer,
        mime,
        file.originalname || 'recording.webm'
      );

      if (transcribeResult && transcribeResult.text) {
        return res.json({
          ok: true,
          text: transcribeResult.text,
          provider: 'elevenlabs',
          language: transcribeResult.languageCode || 'por'
        });
      }
    }

    // Se ElevenLabs não estiver configurado ou falhar
    if (!voiceEngine.isElevenLabsConfigured()) {
      return res.status(200).json({
        ok: false,
        error: 'ELEVENLABS_NOT_CONFIGURED',
        provider: 'browser',
        message: 'ElevenLabs STT não está configurado. O cliente deve usar o Web Speech API do navegador como fallback seguro.'
      });
    }

    return res.status(422).json({
      ok: false,
      error: 'STT_FAILED',
      provider: 'none',
      message: 'Não foi possível transcrever o áudio no servidor. Tente novamente ou use a Web Speech API.'
    });
  });

  // Tasks & Calendar endpoints
  app.get('/api/tasks', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const tasks = memories.filter(m => m.category === 'tarefa' || m.category === 'agenda' || (m.attributes?.tags && m.attributes.tags.includes('task')));
    res.json(tasks);
  });

  app.get('/api/calendar/events', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const events = memories.filter(m => m.type === 'event' || m.type === 'reminder' || !!m.reminder_at);
    res.json(events);
  });

  // Conversation history routes
  app.get('/api/conversation', auth, async (req: Req, res: express.Response) => {
    res.json(USE_LOCAL ? localStore.conversation(req.userId!, 50) : []);
  });

  app.delete('/api/conversation', auth, async (req: Req, res: express.Response) => {
    if (USE_LOCAL) {
      localStore.clearConversation(req.userId!);
      globalContextEngine.clear(req.userId!);
    }
    res.status(204).send();
  });

  // Clear all memories
  app.delete('/api/memories', auth, async (req: Req, res: express.Response) => {
    await repository.clear(req.userId!);
    if (USE_LOCAL) {
      localStore.clear(req.userId!);
      globalContextEngine.clear(req.userId!);
    }
    res.status(204).send();
  });

  // List all memories
  app.get('/api/memories', auth, async (req: Req, res: express.Response) => {
    const list = await repository.list(req.userId!);
    res.json(list);
  });

  // Create memory
  app.post('/api/memories', auth, async (req: Req, res: express.Response) => {
    const content = String(req.body.content || '').trim();
    if (!content) return res.status(400).json({ error: 'Conteúdo vazio' });

    const parsed = parseStatementToMemory(content, req.body.source || 'manual');
    const created = await repository.create(req.userId!, {
      ...parsed,
      ...req.body
    });

    res.status(201).json(created);
  });

  // Update memory
  app.put('/api/memories/:id', auth, async (req: Req, res: express.Response) => {
    const memoryId = String(req.params.id);
    const updated = await repository.update(req.userId!, memoryId, req.body);
    if (!updated) return res.status(404).json({ error: 'Memória não encontrada' });
    res.json(updated);
  });

  // Delete memory
  app.delete('/api/memories/:id', auth, async (req: Req, res: express.Response) => {
    const memoryId = String(req.params.id);
    const ok = await repository.delete(req.userId!, memoryId);
    if (!ok) return res.status(404).json({ error: 'Memória não encontrada' });
    res.status(204).send();
  });

  // Transparency & Privacy Hub endpoint ("O que o Titi sabe sobre você")
  app.get('/api/transparency', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const prefs = await repository.getPreferences(req.userId!);
    const history = await repository.getHistory(req.userId!);

    const categorized = {
      facts: memories.filter(m => m.type !== 'idea' && m.type !== 'reminder' && m.type !== 'preference'),
      preferences: memories.filter(m => m.type === 'preference' || m.category === 'preferencia'),
      reminders: memories.filter(m => m.type === 'reminder' || !!m.reminder_at),
      ideas: memories.filter(m => m.type === 'idea' || m.category === 'ideia')
    };

    res.json({
      totalMemories: memories.length,
      preferences: prefs,
      categorized,
      historyCount: history.length,
      recentHistory: history.slice(0, 20),
      exportedAt: new Date().toISOString()
    });
  });

  // Search memories endpoint
  app.post('/api/search', auth, async (req: Req, res: express.Response) => {
    const q = String(req.body.query || '').trim().toLowerCase();
    const all = await repository.list(req.userId!);
    if (!q) return res.json({ query: '', memories: all });

    const filtered = all.filter(m => {
      const text = `${m.subject || ''} ${m.title || ''} ${m.content || ''} ${m.location || ''} ${(m.entities || []).join(' ')} ${m.category || ''}`.toLowerCase();
      return text.includes(q);
    });

    res.json({ query: q, memories: filtered });
  });

  // Safe Tool execution endpoint
  app.post('/api/tools/execute', auth, async (req: Req, res: express.Response) => {
    const toolCall = req.body.toolCall;
    const isConfirmed = Boolean(req.body.confirmed);

    if (!toolCall || !toolCall.toolName) {
      return res.status(400).json({ error: 'Chamada de ferramenta inválida' });
    }

    const result = await globalToolRegistry.execute(req.userId!, toolCall, repository, isConfirmed);
    res.json(result);
  });

  // Meu Mundo (World Explorer endpoint)
  app.get('/api/world', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const graph = buildLifeGraph(memories);

    const byCategory: Record<string, CoreMemory[]> = {
      casa: [],
      carro: [],
      pet: [],
      documento: [],
      chave: [],
      financeiro: [],
      eletronico: [],
      remedio: [],
      vestuario: [],
      ideia: [],
      agenda: [],
      foto: [],
      preferencia: [],
      objeto: []
    };

    for (const m of memories) {
      if (m.type === 'idea' || m.category === 'ideia') {
        byCategory.ideia.push(m);
      } else if (m.type === 'reminder' || m.reminder_at) {
        byCategory.agenda.push(m);
      } else if (m.type === 'preference' || m.category === 'preferencia') {
        byCategory.preferencia.push(m);
      } else if (m.type === 'photo' || m.source === 'photo') {
        byCategory.foto.push(m);
      } else if (byCategory[m.category]) {
        byCategory[m.category].push(m);
      } else {
        byCategory.objeto.push(m);
      }
    }

    const byLocation: Record<string, CoreMemory[]> = {};
    for (const m of memories) {
      if (m.location) {
        if (!byLocation[m.location]) byLocation[m.location] = [];
        byLocation[m.location].push(m);
      }
    }

    const history = await repository.getHistory(req.userId!);

    res.json({
      total: memories.length,
      byCategory,
      byLocation,
      graph,
      recentHistory: history.slice(0, 15),
      reminders: memories.filter(m => m.type === 'reminder' || !!m.reminder_at),
      ideas: memories.filter(m => m.type === 'idea' || m.category === 'ideia')
    });
  });

  // Life Graph API
  app.get('/api/graph', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const query = String(req.query.q || '').trim();
    if (query) {
      const filtered = queryGraph(query, memories);
      return res.json({ graph: buildLifeGraph(filtered), matches: filtered });
    }
    res.json(buildLifeGraph(memories));
  });

  // Titi Inbox API
  app.get('/api/inbox', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const ideas = memories.filter(m => m.type === 'idea' || m.category === 'ideia');
    res.json(ideas);
  });

  // Reminders API
  app.get('/api/reminders', auth, async (req: Req, res: express.Response) => {
    const memories = await repository.list(req.userId!);
    const reminders = memories.filter(m => m.type === 'reminder' || !!m.reminder_at);
    res.json(reminders);
  });

  // Core Chat / Voice processing endpoint
  app.post('/api/chat', auth, async (req: Req, res: express.Response) => {
    const message = String(req.body.message || '').trim();
    const source = req.body.source === 'voice' ? 'voice' : 'chat';
    const isConfirmed = Boolean(req.body.confirmed);
    if (!message) return res.status(400).json({ error: 'Mensagem vazia' });

    // Process through central Agent Orchestrator
    const result = await agentOrchestrator.processMessage({
      userId: req.userId!,
      message,
      source,
      isConfirmed
    });

    // Maintain conversation persistence for history view
    if (USE_LOCAL) {
      localStore.addConversation(req.userId!, 'user', message);
      if (result.text || result.answer) {
        localStore.addConversation(req.userId!, 'titi', result.text || result.answer || '');
      }
    }

    res.json({
      answer: result.text || result.answer,
      text: result.text || result.answer,
      toolUsed: result.toolUsed,
      toolResult: result.toolResult,
      sound_cue: result.soundCue,
      acknowledge: result.soundCue === 'beep' ? 'beep' : result.soundCue === 'double_beep' ? 'double_beep' : undefined,
      intent: result.intent,
      memories: result.memories,
      saved: result.saved,
      updated: result.updated,
      clarify: result.clarify,
      options: result.options,
      reminder_at: result.reminder_at,
      requiresConfirmation: result.requiresConfirmation,
      confirmationPrompt: result.confirmationPrompt,
      pendingConfirmation: result.pendingConfirmation,
      planId: result.planId,
      planStatus: result.planStatus,
      planSteps: result.planSteps
    });
  });

  // Photo Memory with AI vision
  app.post('/api/memories/photo', auth, upload.single('photo'), async (req: Req, res: express.Response) => {
    if (!req.file) return res.status(400).json({ error: 'Foto não enviada' });
    const description = String(req.body.description || '').trim();

    if (!description && AI_ENABLED) {
      const base64 = req.file.buffer.toString('base64');
      const mime = req.file.mimetype || 'image/jpeg';
      const aiDesc = await aiProvider.analyzePhoto(base64, mime);
      if (aiDesc) {
        return res.status(201).json({
          needs_confirmation: true,
          suggestion: aiDesc,
          filename: req.file.originalname
        });
      }
    }

    if (!description) {
      return res.status(200).json({
        needs_description: true,
        filename: req.file.originalname,
        mime: req.file.mimetype,
        size: req.file.size,
        message: 'Foto recebida. Diga o que você quer que o Titi lembre sobre ela.'
      });
    }

    const parsed = parseStatementToMemory(description, 'photo');
    const created = await repository.create(req.userId!, {
      ...parsed,
      type: 'photo',
      source: 'photo',
      source_media: req.file.originalname
    });

    res.status(201).json({ memory: created, answer: 'Memória visual guardada!' });
  });

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Error handling
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API error:', err);
    if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
    return res.status(500).json({ error: 'Erro interno do servidor' });
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`TITI AGENT 100% OPERACIONAL em http://localhost:${PORT} | modo ${USE_LOCAL ? 'LOCAL' : 'SUPABASE'}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ ERRO CRÍTICO: A porta ${PORT} já está em uso por outro processo.`);
      console.error(`Dica: Defina outra porta via variável de ambiente (ex: PORT=3001) ou encerre o processo anterior.`);
    } else {
      console.error(`❌ ERRO no servidor HTTP:`, err.message || err);
    }
    process.exit(1);
  });
}

startServer();
