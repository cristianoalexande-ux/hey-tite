import React, { useState, useEffect, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Mic,
  MicOff,
  Send,
  Camera,
  Search,
  Check,
  Volume2,
  VolumeX,
  Sparkles,
  Compass,
  Sliders,
  Bell,
  Clock,
  MapPin,
  Trash2,
  Edit2,
  Calendar,
  Share2,
  FileText,
  Brain,
  WandSparkles,
  Square,
  RefreshCw,
  LogIn,
  UserPlus,
  Radio
} from 'lucide-react';
import { Memory, ChatLine, UserPreferences } from './types';
import { PreferencesModal } from './components/PreferencesModal';
import { globalVoiceProvider, cleanTextForSpeech } from './audio/VoiceProvider';

interface WindowSpeech extends Window {
  webkitSpeechRecognition?: any;
  SpeechRecognition?: any;
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: any) => void;
  onerror: (e: any) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const localMode = import.meta.env.VITE_LOCAL_MODE === 'true' || !supabaseUrl || !supabaseAnon;

const supabase = !localMode && supabaseUrl && supabaseAnon
  ? createClient(supabaseUrl, supabaseAnon)
  : null;

async function api(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>)
  };

  if (!localMode && supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers['Authorization'] = `Bearer ${data.session.access_token}`;
    }
  } else {
    headers['Authorization'] = 'Bearer local-dev-token';
  }

  return fetch(path, { ...options, headers });
}

export function App() {
  const [tab, setTab] = useState<'home' | 'search' | 'memories' | 'reminders'>('home');
  const [memories, setMemories] = useState<Memory[]>([]);
  const [reminders, setReminders] = useState<Memory[]>([]);
  const [query, setQuery] = useState('');
  const [chat, setChat] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<any>({ id: 'local-user', email: 'local@hey-titi.local' });
  const [notice, setNotice] = useState('');
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [sound, setSound] = useState(true);
  const [conversation, setConversation] = useState<ChatLine[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiModel, setAiModel] = useState<string | null>(null);
  const [elevenLabsEnabled, setElevenLabsEnabled] = useState(false);
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const [personalityMode, setPersonalityMode] = useState('casa');
  const [preferences, setPreferences] = useState<UserPreferences>({
    voice: 'Achird',
    speed: 1.0,
    humor: 1,
    mode: 'casa',
    language: 'pt-BR',
    formality: 'casual',
    verbosity: 'direct',
    proactivity: 'normal',
    customVoice: {
      name: 'Minha Voz',
      isCloned: false,
      baseVoice: 'Achird',
      pitch: 1.0,
      speed: 1.0
    }
  });

  const recognitionRef = useRef<Recognition | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (localMode) {
      setUser({ id: 'local-user', email: 'local@hey-titi.local' });
      return;
    }
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const w = window as WindowSpeech;
    setSpeechSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition || navigator.mediaDevices));

    // Monitora estados do VoiceProvider
    globalVoiceProvider.onStateChange((state) => {
      setSpeaking(state === 'speaking');
    });

    globalVoiceProvider.onMicStateChange((micState) => {
      setTranscribing(micState === 'transcribing' || micState === 'processing');
      setListening(micState === 'recording');
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const r = await api('/api/ai/status');
        if (r.ok) {
          const d = await r.json();
          setAiEnabled(!!d.enabled);
          setAiModel(d.model || null);
          setElevenLabsEnabled(!!d.elevenlabs);
        }
      } catch {}
      try {
        const pr = await api('/api/preferences');
        if (pr.ok) {
          const pd = await pr.json();
          setPreferences((prev) => ({ ...prev, ...pd }));
          if (pd.mode) setPersonalityMode(pd.mode);
        }
      } catch {}
    })();
  }, [user]);

  async function handleSavePreferences(newPrefs: Partial<UserPreferences>) {
    try {
      const updated = { ...preferences, ...newPrefs };
      setPreferences(updated);
      if (updated.mode) setPersonalityMode(updated.mode);
      await api('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify(updated)
      });
      setNotice('Preferências de voz e personalidade salvas!');
    } catch {
      setNotice('Erro ao salvar preferências.');
    }
  }

  async function handleTestVoice(voiceId: string, speed: number, customText?: string) {
    globalVoiceProvider.stopSpeaking();
    try {
      const res = await api('/api/voices/test', {
        method: 'POST',
        body: JSON.stringify({ voice: voiceId, speed, text: customText })
      });
      const data = await res.json();
      if (data.audioBase64) {
        const audioSrc = `data:${data.mimeType || 'audio/mp3'};base64,${data.audioBase64}`;
        const audio = new Audio(audioSrc);
        audio.playbackRate = speed;
        audio.play().catch(() => {
          fallbackSpeechSynthesis(customText || 'Olá! Esse é um teste da minha voz.');
        });
      } else {
        fallbackSpeechSynthesis(customText || 'Olá! Esse é um teste da minha voz.');
      }
    } catch {
      fallbackSpeechSynthesis(customText || 'Olá! Esse é um teste da minha voz.');
    }
  }

  function fallbackSpeechSynthesis(text: string) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(cleanTextForSpeech(text));
    u.lang = 'pt-BR';
    u.rate = preferences.speed || 1.0;
    window.speechSynthesis.speak(u);
  }

  async function auth() {
    if (localMode) {
      setUser({ id: 'local-user', email: email || 'local@hey-titi.local' });
      setNotice('Modo local ativo.');
      return;
    }
    if (!supabase) return setNotice('Configure o Supabase no .env do frontend.');
    const fn = authMode === 'login' ? supabase.auth.signInWithPassword : supabase.auth.signUp;
    const { error } = await fn({ email, password });
    setNotice(error?.message || 'Acesso realizado.');
  }

  async function loadMemories() {
    try {
      const r = await api('/api/memories');
      if (r.ok) setMemories(await r.json());
    } catch {
      setNotice('API indisponível. Rode npm run dev.');
    }
  }

  async function loadReminders() {
    try {
      const r = await api('/api/reminders');
      if (r.ok) setReminders(await r.json());
    } catch {}
  }

  useEffect(() => {
    if (user) {
      loadMemories();
      loadReminders();
    }
  }, [user]);

  async function ask(message = chat) {
    if (!message.trim()) return;
    globalVoiceProvider.stopSpeaking();
    setLoading(true);
    setChat(message);

    try {
      const context = conversation
        .filter((x) => x.text)
        .slice(-8)
        .map((line) => ({ role: line.role, text: line.text }));

      const r = await api('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message, context, source: listening ? 'voice' : 'chat' })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Erro ao processar');

      const isSilent = data.intent === 'statement' && !data.answer;
      setAnswer(data.answer || '');

      setConversation((c) => [
        ...c,
        { role: 'user', text: message },
        {
          role: 'titi',
          text: data.answer || '',
          silent: isSilent,
          planStatus: data.planStatus,
          planSteps: data.planSteps
        }
      ]);

      if (isSilent) {
        globalVoiceProvider.playBeep();
      } else if (data.answer && sound) {
        await globalVoiceProvider.speak(data.answer, preferences);
      }

      if (data.intent === 'reminder' || data.reminder_at) await loadReminders();
      await loadMemories();
      setChat('');
    } catch (e: any) {
      setNotice(e?.message || 'Não consegui falar com o backend.');
    } finally {
      setLoading(false);
    }
  }

  async function search() {
    if (!query.trim()) {
      loadMemories();
      setTab('search');
      return;
    }
    setLoading(true);
    try {
      const r = await api('/api/search', {
        method: 'POST',
        body: JSON.stringify({ query })
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setMemories(d.memories || []);
      setTab('search');
    } catch {
      setNotice('Não consegui pesquisar agora.');
    } finally {
      setLoading(false);
    }
  }

  // Controle integrado de Microfone: ElevenLabs Scribe STT + Web Speech fallback
  async function toggleMicrophone() {
    if (listening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        setListening(false);
        return;
      }

      // Finaliza gravação via MediaRecorder e envia ao STT
      try {
        const transResult = await globalVoiceProvider.stopRecordingAndTranscribe();
        if (transResult && transResult.text) {
          ask(transResult.text);
        }
      } catch {
        setListening(false);
      }
      return;
    }

    globalVoiceProvider.stopSpeaking();

    // 1. Se ElevenLabs estiver disponível, grava áudio nativo para enviar ao Scribe STT
    if (elevenLabsEnabled && navigator.mediaDevices) {
      try {
        await globalVoiceProvider.startRecording();
        return;
      } catch (err) {
        console.warn('Erro no MediaRecorder, tentando Web Speech API:', err);
      }
    }

    // 2. Fallback Web Speech Recognition
    const w = window as WindowSpeech;
    const R = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!R) {
      return setNotice('Reconhecimento de voz não suportado neste navegador.');
    }

    const rec = new R();
    recognitionRef.current = rec;
    rec.lang = 'pt-BR';
    rec.continuous = false;
    rec.interimResults = true;

    rec.onresult = (e: any) => {
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
      }
      if (final) {
        setListening(false);
        ask(final.trim());
      }
    };

    rec.onerror = (e: any) => {
      setListening(false);
      setNotice(`Microfone: ${e.error || 'erro ao escutar'}`);
    };

    rec.onend = () => setListening(false);
    setListening(true);
    setNotice('');
    rec.start();
  }

  async function handlePhoto(file: File) {
    setPhoto(URL.createObjectURL(file));
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const r = await api('/api/memories/photo', { method: 'POST', body: fd });
      const d = await r.json();

      if (d.suggestion) {
        const confirm = window.confirm(`O Titi sugeriu:\n\n${d.suggestion}\n\nGuardar essa memória?`);
        if (confirm) {
          const f = new FormData();
          f.append('photo', file);
          f.append('description', d.suggestion);
          await api('/api/memories/photo', { method: 'POST', body: f });
          setNotice('Memória visual guardada.');
        }
      } else if (d.needs_description) {
        const description = window.prompt('O que você quer que o Titi lembre sobre esta foto?');
        if (description) {
          const f = new FormData();
          f.append('photo', file);
          f.append('description', description);
          await api('/api/memories/photo', { method: 'POST', body: f });
          setNotice('Memória visual guardada.');
        }
      }
      await loadMemories();
    } catch {
      setNotice('Não consegui guardar essa foto.');
    }
  }

  async function deleteMemory(id: string) {
    try {
      const r = await api(`/api/memories/${id}`, { method: 'DELETE' });
      if (r.ok) {
        setMemories((prev) => prev.filter((m) => m.id !== id));
        setReminders((prev) => prev.filter((m) => m.id !== id));
        setNotice('Memória removida.');
      }
    } catch {
      setNotice('Não foi possível remover a memória.');
    }
  }

  async function updateMode(newMode: string) {
    setPersonalityMode(newMode);
    try {
      await api('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({ mode: newMode })
      });
      setNotice(`Modo ajustado para: ${newMode}`);
    } catch {}
  }

  async function logout() {
    globalVoiceProvider.stopSpeaking();
    if (!localMode) await supabase?.auth.signOut();
    setUser(null);
  }

  if (!user) {
    return (
      <main className="auth">
        <section className="auth-card">
          <div className="logo">🧠</div>
          <h1>HEY TITI</h1>
          <p>Seu segundo cérebro.</p>
          <p className="muted">Você esquece. O Titi lembra.</p>
          <input placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input
            placeholder="Senha"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="primary full" onClick={auth}>
            {authMode === 'login' ? (
              <>
                <LogIn /> Entrar
              </>
            ) : (
              <>
                <UserPlus /> Criar conta
              </>
            )}
          </button>
          <button className="link" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
            {authMode === 'login' ? 'Criar uma conta' : 'Já tenho uma conta'}
          </button>
          {notice && <div className="notice">{notice}</div>}
        </section>
      </main>
    );
  }

  const status = listening
    ? 'O Titi está ouvindo...'
    : transcribing
    ? 'Transcrevendo áudio...'
    : loading
    ? 'O Titi está pensando...'
    : speaking
    ? 'O Titi está falando...'
    : answer
    ? 'Pronto'
    : 'Esperando você';

  return (
    <main className="app">
      {/* Top Header */}
      <header>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              fontSize: '22px',
              background: '#1a1a1f',
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              display: 'grid',
              placeItems: 'center',
              border: '1px solid #282830'
            }}
          >
            🧠
          </div>
          <div>
            <strong>HEY TITI</strong>
            <span>Seu segundo cérebro</span>
          </div>
        </div>
        <div className="header-actions">
          <span className="mode-tag">
            {elevenLabsEnabled ? 'Voz ElevenLabs' : aiEnabled ? `IA ${aiModel || 'Gemini'}` : 'IA Local'}
          </span>
          <button
            className="icon-btn"
            title="Ajustar Personalidade & Voz"
            onClick={() => setIsPrefsOpen(!isPrefsOpen)}
          >
            <Sliders size={17} />
          </button>
          <button
            className="icon-btn"
            title={sound ? 'Silenciar voz' : 'Ativar voz'}
            onClick={() => {
              setSound(!sound);
              if (sound) globalVoiceProvider.stopSpeaking();
            }}
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="ghost" onClick={logout}>
            Sair
          </button>
        </div>
      </header>

      {/* Full Voice & Personality Preferences Modal */}
      <PreferencesModal
        isOpen={isPrefsOpen}
        onClose={() => setIsPrefsOpen(false)}
        preferences={preferences}
        onSave={handleSavePreferences}
        onTestVoice={handleTestVoice}
      />

      {/* Central Hero with glowing pulsing Orb */}
      <section className="hero">
        <div
          className={`orb ${listening ? 'listening' : ''} ${loading || transcribing ? 'thinking' : ''} ${speaking ? 'speaking' : ''}`}
          onClick={toggleMicrophone}
          style={{ cursor: 'pointer' }}
          title={listening ? 'Clique para parar de falar' : 'Clique para falar com o Titi'}
        >
          <span>🧠</span>
        </div>
        <div className="status-pill">
          <span className={`status-dot ${listening || loading || transcribing || speaking ? 'live' : ''}`}></span>
          {status}
        </div>
        <h1>Fala comigo.</h1>
        <p>O mesmo microfone para guardar uma memória ou perguntar qualquer coisa.</p>
      </section>

      {/* Assistant Interactive Panel */}
      <section className="assistant-panel">
        {conversation.length === 0 ? (
          <div className="welcome">
            <Sparkles />
            <div>
              <strong>Comece do jeito que você fala normalmente.</strong>
              <p>“Guardei a chave reserva em cima da geladeira.”</p>
              <p>“Cadê a chave reserva?”</p>
              <p>“O que você sabe sobre meu carro?”</p>
            </div>
          </div>
        ) : (
          <div className="chat-history">
            {conversation.slice(-12).map((m, i) => (
              <div key={i} className={`bubble ${m.role} ${m.silent ? 'silent' : ''}`}>
                <div className="bubble-header">
                  <b>{m.role === 'titi' ? 'Titi' : 'Você'}</b>
                  {m.role === 'titi' && !m.silent && (
                    <button
                      className="mini-speak-btn"
                      onClick={() => globalVoiceProvider.speak(m.text, preferences)}
                      title="Ouvir resposta"
                    >
                      <Volume2 size={13} />
                    </button>
                  )}
                </div>
                {m.silent ? (
                  <div className="beep-line">
                    <span></span>
                    <span></span>
                    <span></span>
                    memória guardada
                  </div>
                ) : (
                  <>
                    <p>{m.text}</p>
                    {m.planSteps && m.planSteps.length > 1 && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-700/40 text-[11px] text-cyan-300/80 flex items-center gap-1">
                        <Sparkles size={11} /> {m.planSteps.length} etapas executadas ({m.planStatus})
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="composer">
          <textarea
            value={chat}
            onChange={(e) => setChat(e.target.value)}
            placeholder="Fale comigo..."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                ask();
              }
            }}
          />
          <div className="composer-status">
            {listening
              ? 'Ouvindo… clique no microfone para enviar.'
              : transcribing
              ? 'Transcrevendo com precisão neural…'
              : loading
              ? 'Pensando…'
              : speaking
              ? 'Titi falando…'
              : speechSupported
              ? 'Pronto para ouvir'
              : 'Voz não disponível neste navegador'}
          </div>
          <div className="actions">
            <button
              className={`primary round ${listening ? 'recording' : ''}`}
              onClick={toggleMicrophone}
              title={listening ? 'Parar e transcrever' : 'Falar com Titi'}
            >
              {listening ? <MicOff size={22} /> : <Mic size={22} />}
            </button>
            <button
              className="primary round"
              onClick={() => ask()}
              disabled={!chat.trim() || loading}
              title="Enviar mensagem"
            >
              <Send size={20} />
            </button>
            <button className="action" onClick={() => fileRef.current?.click()} title="Adicionar foto">
              <Camera size={18} />
              <span>Foto</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePhoto(f);
              }}
            />
            {speaking && (
              <button
                className="action"
                onClick={() => globalVoiceProvider.stopSpeaking()}
                title="Parar áudio imediatamente"
              >
                <Square size={16} />
                <span>Parar voz</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Answer Callout Card */}
      {answer && (
        <section className="answer">
          <div className="answer-badge">
            <Brain size={18} />
          </div>
          <div style={{ flex: 1 }}>
            <b>Titi</b>
            <p>{answer}</p>
          </div>
          <button
            className="speak-again"
            onClick={() => globalVoiceProvider.speak(answer, preferences)}
            title="Ouvir novamente"
          >
            <Volume2 size={20} />
          </button>
        </section>
      )}

      {/* Quick Action Suggestion Pills */}
      <section className="quick-actions">
        <button onClick={() => setChat('O que você lembra de mim?')}>
          <WandSparkles size={15} /> O que você lembra?
        </button>
        <button onClick={() => setChat('O que você sabe sobre meu carro?')}>
          <Brain size={15} /> Sobre meu carro
        </button>
        <button onClick={() => setChat('Onde tá minha chave de casa?')}>
          <MapPin size={15} /> Onde tá a chave?
        </button>
        <button onClick={() => setChat('Me lembra de pagar o cartão amanhã às 9h')}>
          <Bell size={15} /> Criar lembrete
        </button>
      </section>

      {/* Mode Switcher Bar */}
      <section className="modes-bar">
        <span className="modes-title">Modos de Atuação:</span>
        <div className="modes-list">
          {['casa', 'trabalho', 'viagem', 'foco', 'zen', 'amigo'].map((m) => (
            <button
              key={m}
              className={`mode-btn ${personalityMode === m ? 'active' : ''}`}
              onClick={() => updateMode(m)}
            >
              {m === 'casa'
                ? '🏠 Casa'
                : m === 'trabalho'
                ? '💼 Trabalho'
                : m === 'viagem'
                ? '✈️ Viagem'
                : m === 'foco'
                ? '⚡ Foco'
                : m === 'zen'
                ? '🌿 Zen'
                : '🤝 Amigo'}
            </button>
          ))}
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav className="tabs">
        <button className={tab === 'home' ? 'active' : ''} onClick={() => setTab('home')}>
          <Brain size={18} /> Início
        </button>
        <button className={tab === 'search' ? 'active' : ''} onClick={() => { setTab('search'); loadMemories(); }}>
          <Search size={18} /> Buscar
        </button>
        <button className={tab === 'memories' ? 'active' : ''} onClick={() => { setTab('memories'); loadMemories(); }}>
          <Compass size={18} /> Memórias ({memories.length})
        </button>
        <button className={tab === 'reminders' ? 'active' : ''} onClick={() => { setTab('reminders'); loadReminders(); }}>
          <Bell size={18} /> Lembretes ({reminders.length})
        </button>
      </nav>

      {/* Notifications Notice Bar */}
      {notice && (
        <div className="notice-bar">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}>×</button>
        </div>
      )}

      {/* Tab: Search */}
      {tab === 'search' && (
        <section className="content-panel">
          <div className="search-bar">
            <input
              type="text"
              placeholder="Pesquisar memórias, objetos, locais..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && search()}
            />
            <button className="primary" onClick={search}>
              <Search size={16} /> Buscar
            </button>
          </div>
          <div className="memory-grid">
            {memories.map((m) => (
              <div key={m.id} className="memory-card">
                <div className="memory-header">
                  <strong>{m.subject || m.title || 'Sem título'}</strong>
                  <span className="badge">{m.category || m.type}</span>
                </div>
                <p className="memory-content">{m.content}</p>
                {m.location && (
                  <div className="memory-location">
                    <MapPin size={14} /> {m.location}
                  </div>
                )}
                <div className="memory-footer">
                  <span className="time">{new Date(m.created_at || Date.now()).toLocaleDateString('pt-BR')}</span>
                  <button className="delete-btn" onClick={() => deleteMemory(m.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab: Memories */}
      {tab === 'memories' && (
        <section className="content-panel">
          <div className="panel-header">
            <h3>Suas Memórias Salvas ({memories.length})</h3>
            <button className="refresh-btn" onClick={loadMemories}>
              <RefreshCw size={15} /> Atualizar
            </button>
          </div>
          <div className="memory-grid">
            {memories.map((m) => (
              <div key={m.id} className="memory-card">
                <div className="memory-header">
                  <strong>{m.subject || m.title || 'Sem título'}</strong>
                  <span className="badge">{m.category || m.type}</span>
                </div>
                <p className="memory-content">{m.content}</p>
                {m.location && (
                  <div className="memory-location">
                    <MapPin size={14} /> {m.location}
                  </div>
                )}
                {m.previous_locations && m.previous_locations.length > 0 && (
                  <div className="previous-locations text-xs text-slate-400 mt-1">
                    Locais anteriores: {m.previous_locations.join(' ➔ ')}
                  </div>
                )}
                <div className="memory-footer">
                  <span className="time">{new Date(m.created_at || Date.now()).toLocaleDateString('pt-BR')}</span>
                  <button className="delete-btn" onClick={() => deleteMemory(m.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab: Reminders */}
      {tab === 'reminders' && (
        <section className="content-panel">
          <div className="panel-header">
            <h3>Lembretes & Agendamentos ({reminders.length})</h3>
            <button className="refresh-btn" onClick={loadReminders}>
              <RefreshCw size={15} /> Atualizar
            </button>
          </div>
          <div className="reminders-list">
            {reminders.map((r) => (
              <div key={r.id} className="reminder-item">
                <div className="reminder-icon">
                  <Clock size={18} />
                </div>
                <div className="reminder-details">
                  <strong>{r.subject || r.title}</strong>
                  <p>{r.content}</p>
                  {r.reminder_at && (
                    <span className="reminder-time">
                      <Calendar size={13} /> {new Date(r.reminder_at).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>
                <button className="delete-btn" onClick={() => deleteMemory(r.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
export default App;
