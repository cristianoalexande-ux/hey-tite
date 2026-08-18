import React, { useState, useRef, useEffect } from 'react';
import { UserPreferences } from '../types';
import {
  X,
  Volume2,
  Sliders,
  Briefcase,
  Home,
  Zap,
  Leaf,
  Mic,
  Square,
  Sparkles,
  Check,
  User,
  Upload,
  Plane,
  HeartHandshake,
  Headphones,
  Play,
  RotateCcw,
  Radio,
  AlertCircle
} from 'lucide-react';

interface PreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  onSave: (prefs: Partial<UserPreferences>) => void;
  onTestVoice?: (voice: string, speed: number, customText?: string) => void;
}

interface VoiceOption {
  id: string;
  name: string;
  lang: string;
  gender: string;
  description?: string;
  desc?: string;
  category?: string;
  isCustom?: boolean;
  provider?: 'elevenlabs' | 'gemini' | 'custom' | 'browser';
  previewUrl?: string;
  badge?: string;
  role?: string;
}

export const PreferencesModal: React.FC<PreferencesModalProps> = ({
  isOpen,
  onClose,
  preferences,
  onSave,
  onTestVoice
}) => {
  const [localPrefs, setLocalPrefs] = useState<UserPreferences>(preferences);
  const [activeTab, setActiveTab] = useState<'voice' | 'voice_studio' | 'custom_voice' | 'personality'>('voice');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [customVoiceName, setCustomVoiceName] = useState(preferences.customVoice?.name || 'Minha Voz');
  const [testingVoiceId, setTestingVoiceId] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<'elevenlabs' | 'gemini' | 'browser'>('browser');
  const [isElevenLabsActive, setIsElevenLabsActive] = useState<boolean>(false);
  const [serverVoices, setServerVoices] = useState<VoiceOption[]>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [selectedStudioPhrase, setSelectedStudioPhrase] = useState<string>(
    'Tá na segunda gaveta... você colocou lá ontem.'
  );

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Carrega vozes reais do backend
  useEffect(() => {
    if (!isOpen) return;

    setLocalPrefs(preferences);
    if (preferences.customVoice?.name) {
      setCustomVoiceName(preferences.customVoice.name);
    }

    const loadVoices = async () => {
      setLoadingVoices(true);
      try {
        const res = await fetch('/api/voice/voices');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.voices) && data.voices.length > 0) {
            setServerVoices(data.voices);
          }
          if (data.provider) {
            setActiveProvider(data.provider);
          }
          setIsElevenLabsActive(!!data.isElevenLabsConfigured);
        }
      } catch (err) {
        console.warn('Erro ao carregar vozes do servidor:', err);
      } finally {
        setLoadingVoices(false);
      }
    };

    loadVoices();
  }, [isOpen, preferences]);

  if (!isOpen) return null;

  // Vozes fallback caso a API demore a carregar
  const fallbackVoices: VoiceOption[] = [
    {
      id: 'Achird',
      name: 'Achird',
      role: 'Titi Natural & Fluído',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Voz amigável, fluída e calorosa com cadência brasileira impecável',
      badge: 'Recomendada',
      provider: 'gemini'
    },
    {
      id: 'Zubenelgenubi',
      name: 'Zubenelgenubi',
      role: 'Titi Conversacional',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Ritmo solto, expressivo, dinâmico e muito espontâneo',
      badge: 'Casual',
      provider: 'gemini'
    },
    {
      id: 'Despina',
      name: 'Despina',
      role: 'Titi Acolhedora',
      gender: 'Feminina',
      lang: 'pt-BR',
      desc: 'Suave, calorosa, muito compreensiva e natural',
      badge: 'Acolhedora',
      provider: 'gemini'
    },
    {
      id: 'Achernar',
      name: 'Achernar',
      role: 'Titi Confiante',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Firme, madura, segura e equilibrada',
      badge: 'Seguro',
      provider: 'gemini'
    },
    {
      id: 'Gacrux',
      name: 'Gacrux',
      role: 'Titi Focado & Sereno',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Tom estável, calmo e concentrado',
      badge: 'Sereno',
      provider: 'gemini'
    },
    {
      id: 'Charon',
      name: 'Charon',
      role: 'Titi Clássico',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Natural, companheiro e próximo para o dia a dia',
      badge: 'Clássico',
      provider: 'gemini'
    },
    {
      id: 'Puck',
      name: 'Puck',
      role: 'Titi Parceiro',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Jovem, descontraída, ágil e expressiva',
      badge: 'Dinâmico',
      provider: 'gemini'
    },
    {
      id: 'Fenrir',
      name: 'Fenrir',
      role: 'Titi Foco',
      gender: 'Masculina',
      lang: 'pt-BR',
      desc: 'Voz clara, profissional e segura',
      badge: 'Firme',
      provider: 'gemini'
    },
    {
      id: 'Zephyr',
      name: 'Zephyr',
      role: 'Titi Zen',
      gender: 'Feminina',
      lang: 'pt-BR',
      desc: 'Suave, relaxante, empática e acolhedora',
      badge: 'Zen',
      provider: 'gemini'
    },
    {
      id: 'Kore',
      name: 'Kore',
      role: 'Titi Gentil',
      gender: 'Feminina',
      lang: 'pt-BR',
      desc: 'Clara, refinada, elegante e precisa',
      badge: 'Articulado',
      provider: 'gemini'
    },
    {
      id: 'Aoede',
      name: 'Aoede',
      role: 'Titi Melódico',
      gender: 'Feminina',
      lang: 'pt-BR',
      desc: 'Expressiva, fluida, calorosa e envolvente',
      badge: 'Expressivo',
      provider: 'gemini'
    }
  ];

  const availableVoices = serverVoices.length > 0 ? serverVoices : fallbackVoices;

  const testPhrases = [
    { label: 'Frase Curta', text: 'Tá na segunda gaveta... você colocou lá ontem.' },
    { label: 'Frase Casual', text: 'Oi! Tô por aqui. O que a gente vai resolver hoje?' },
    { label: 'Frase de Humor', text: 'Beleza, guardei aqui. Pelo menos essa já tem endereço fixo!' },
    { label: 'Frase com Siglas BR', text: 'Seu comprovante do PIX e sua CNH já tão salvos nos documentos.' },
    { label: 'Frase Importante', text: 'Lembrete agendado: pagar o IPVA amanhã às nove da manhã.' }
  ];

  const handleSaveAndClose = () => {
    onSave(localPrefs);
    onClose();
  };

  const handleTestVoice = (voiceId: string, customText?: string) => {
    setTestingVoiceId(voiceId);
    if (onTestVoice) {
      onTestVoice(voiceId, localPrefs.speed, customText);
    }
    setTimeout(() => setTestingVoiceId(null), 3500);
  };

  const startVoiceSampleRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        setRecordedAudioUrl(audioUrl);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64Data = reader.result as string;
          const updatedCustomVoice = {
            sampleData: base64Data,
            name: customVoiceName,
            pitch: 1.0,
            speed: localPrefs.speed,
            baseVoice: 'Achird',
            isCloned: true,
            createdAt: new Date().toISOString()
          };

          setLocalPrefs((prev) => ({
            ...prev,
            voice: 'custom',
            customVoice: updatedCustomVoice
          }));
        };

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
    } catch {
      alert('Não foi possível acessar o microfone para gravar amostra de voz.');
    }
  };

  const stopVoiceSampleRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const audioUrl = URL.createObjectURL(file);
    setRecordedAudioUrl(audioUrl);

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = () => {
      const base64Data = reader.result as string;
      const updatedCustomVoice = {
        sampleData: base64Data,
        name: customVoiceName || file.name.replace(/\.[^/.]+$/, ''),
        pitch: 1.0,
        speed: localPrefs.speed,
        baseVoice: 'Achird',
        isCloned: true,
        createdAt: new Date().toISOString()
      };

      setLocalPrefs((prev) => ({
        ...prev,
        voice: 'custom',
        customVoice: updatedCustomVoice
      }));
      setIsUploading(false);
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="bg-[#121217] border border-[#262630] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-slate-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#23232c] flex items-center justify-between bg-[#16161d]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center border border-purple-500/20">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white tracking-wide flex items-center gap-2">
                Titi V12 — Voz, Personalidade & Estúdio
                {isElevenLabsActive && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">
                    ElevenLabs Ativo
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">Assistente pessoal conversacional com sotaque e cadência brasileira</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#282834] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#23232c] bg-[#14141a] px-4 pt-2 gap-1.5 text-xs overflow-x-auto">
          <button
            onClick={() => setActiveTab('voice')}
            className={`px-3.5 py-2.5 rounded-t-lg font-medium transition flex items-center gap-2 border-b-2 whitespace-nowrap ${
              activeTab === 'voice'
                ? 'border-purple-500 text-white bg-[#1a1a24]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Volume2 className="w-4 h-4 text-purple-400" />
            Seleção de Vozes ({availableVoices.length})
          </button>
          <button
            onClick={() => setActiveTab('voice_studio')}
            className={`px-3.5 py-2.5 rounded-t-lg font-medium transition flex items-center gap-2 border-b-2 whitespace-nowrap ${
              activeTab === 'voice_studio'
                ? 'border-purple-500 text-white bg-[#1a1a24]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="w-4 h-4 text-blue-400" />
            Estúdio de Frases
          </button>
          <button
            onClick={() => setActiveTab('custom_voice')}
            className={`px-3.5 py-2.5 rounded-t-lg font-medium transition flex items-center gap-2 border-b-2 whitespace-nowrap ${
              activeTab === 'custom_voice'
                ? 'border-purple-500 text-white bg-[#1a1a24]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-4 h-4 text-emerald-400" />
            Minha Voz
            {localPrefs.customVoice?.isCloned && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('personality')}
            className={`px-3.5 py-2.5 rounded-t-lg font-medium transition flex items-center gap-2 border-b-2 whitespace-nowrap ${
              activeTab === 'personality'
                ? 'border-purple-500 text-white bg-[#1a1a24]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            Modos & Humor
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm bg-[#121217]">
          {/* TAB 1: Human-like Voices */}
          {activeTab === 'voice' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Vozes Disponíveis (Português Brasil)
                  </label>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Provedor atual:{' '}
                    <span className="text-purple-400 font-medium capitalize">
                      {isElevenLabsActive ? 'ElevenLabs TTS' : activeProvider === 'gemini' ? 'Gemini Neural' : 'Navegador Web'}
                    </span>
                  </p>
                </div>
                {loadingVoices && (
                  <span className="text-xs text-slate-400 animate-pulse">Sincronizando vozes...</span>
                )}
              </div>

              {/* Sliders de Velocidade e Tom */}
              <div className="p-4 rounded-xl bg-[#161620] border border-[#262634] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">Velocidade da Fala:</span>
                  <span className="text-purple-400 font-mono font-bold">{localPrefs.speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.5"
                  step="0.1"
                  value={localPrefs.speed}
                  onChange={(e) => setLocalPrefs({ ...localPrefs, speed: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-[#28283a] rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>0.7x (Calmo)</span>
                  <span>1.0x (Natural)</span>
                  <span>1.5x (Rápido)</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableVoices.map((v) => {
                  const active = localPrefs.voice === v.id;
                  const isTesting = testingVoiceId === v.id;

                  return (
                    <div
                      key={v.id}
                      className={`relative p-3.5 rounded-xl border transition flex flex-col justify-between ${
                        active
                          ? 'border-purple-500 bg-purple-950/25 ring-1 ring-purple-500/50 text-white'
                          : 'border-[#262632] bg-[#171720] hover:border-[#3a3a4c] text-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white">{v.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#252533] text-slate-400 border border-[#343444]">
                              {v.gender}
                            </span>
                            {v.badge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                {v.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-medium text-purple-400 mt-0.5">{v.role || v.description || v.desc}</div>
                        </div>
                        {active && (
                          <div className="w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center text-white shrink-0">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                        {v.desc || v.description || 'Voz neural para interação em português brasileiro.'}
                      </p>

                      <div className="flex items-center gap-2 pt-2 border-t border-[#232330]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTestVoice(v.id);
                          }}
                          disabled={isTesting}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#252533] hover:bg-[#323246] text-xs font-medium text-slate-200 transition flex items-center justify-center gap-1.5"
                        >
                          <Volume2 className={`w-3.5 h-3.5 ${isTesting ? 'animate-bounce text-purple-400' : 'text-slate-400'}`} />
                          {isTesting ? 'Ouvindo...' : 'Ouvir exemplo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLocalPrefs({ ...localPrefs, voice: v.id })}
                          className={`py-1.5 px-3 rounded-lg text-xs font-medium transition ${
                            active
                              ? 'bg-purple-600 text-white'
                              : 'bg-[#1e1e2b] text-slate-300 hover:bg-purple-600 hover:text-white'
                          }`}
                        >
                          {active ? 'Selecionada' : 'Selecionar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: Voice Studio */}
          {activeTab === 'voice_studio' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Estúdio de Comparação de Frases
                </label>
                <p className="text-xs text-slate-400 mt-1">
                  Teste o ritmo, a entonação brasileira e o tempo de resposta da voz atual: <strong className="text-purple-300">{localPrefs.voice}</strong>
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-400 font-medium">Selecione uma frase brasileira para testar:</label>
                <div className="grid grid-cols-1 gap-2">
                  {testPhrases.map((phrase, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedStudioPhrase(phrase.text)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                        selectedStudioPhrase === phrase.text
                          ? 'border-blue-500 bg-blue-950/20 text-white'
                          : 'border-[#262632] bg-[#171720] hover:border-[#353545] text-slate-300'
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-semibold text-blue-400 uppercase tracking-wider block mb-0.5">
                          {phrase.label}
                        </span>
                        <span className="text-xs font-medium text-slate-200">{phrase.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleTestVoice(localPrefs.voice, phrase.text);
                        }}
                        className="p-2 rounded-lg bg-[#252533] hover:bg-blue-600 hover:text-white text-blue-400 transition ml-3 shrink-0"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleTestVoice(localPrefs.voice, selectedStudioPhrase)}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-medium text-xs flex items-center justify-center gap-2 shadow-lg shadow-purple-900/20 transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Ouvir Frase Selecionada com {localPrefs.voice} ({localPrefs.speed}x)
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: Minha Voz (Perfil Personalizado) */}
          {activeTab === 'custom_voice' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#171722] border border-[#272736] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-white">Criar Perfil de Voz Própria</h4>
                    <p className="text-xs text-slate-400">
                      Grave sua voz ou envie um áudio para calibrar os tons do assistente.
                    </p>
                  </div>
                </div>

                {localPrefs.customVoice?.isCloned ? (
                  <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs text-emerald-200 font-medium">
                        Perfil ativo: <strong>{localPrefs.customVoice.name || 'Minha Voz'}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTestVoice('custom')}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition"
                    >
                      Testar
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-amber-950/25 border border-amber-500/30 flex items-center gap-2 text-amber-300 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Essa voz ainda não está configurada. Grave uma amostra abaixo para ativá-la.</span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <label className="text-xs text-slate-400 font-medium">Nome do seu perfil de voz:</label>
                <input
                  type="text"
                  value={customVoiceName}
                  onChange={(e) => setCustomVoiceName(e.target.value)}
                  placeholder="Ex: Minha Voz Principal"
                  className="w-full bg-[#171722] border border-[#272736] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Gravação / Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={isRecording ? stopVoiceSampleRecording : startVoiceSampleRecording}
                  className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 text-center transition ${
                    isRecording
                      ? 'border-red-500 bg-red-950/30 text-red-300 animate-pulse'
                      : 'border-[#272736] bg-[#171722] hover:border-emerald-500 text-slate-300'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isRecording ? 'bg-red-500 text-white' : 'bg-[#252533] text-emerald-400'}`}>
                    {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-5 h-5" />}
                  </div>
                  <div>
                    <span className="font-semibold text-xs text-white block">
                      {isRecording ? `Gravando (${recordingDuration}s)` : 'Gravar pelo Microfone'}
                    </span>
                    <span className="text-[11px] text-slate-400">Fale por 5 a 10 segundos</span>
                  </div>
                </button>

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="p-4 rounded-xl border border-[#272736] bg-[#171722] hover:border-emerald-500 cursor-pointer flex flex-col items-center justify-center gap-2 text-center transition text-slate-300"
                >
                  <div className="w-10 h-10 rounded-full bg-[#252533] text-blue-400 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-semibold text-xs text-white block">
                      {isUploading ? 'Processando áudio...' : 'Upload de Arquivo de Áudio'}
                    </span>
                    <span className="text-[11px] text-slate-400">MP3, WAV ou WebM</span>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Personalidade & Modos */}
          {activeTab === 'personality' && (
            <div className="space-y-5">
              {/* Nível de Humor */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Nível de Humor Contextual
                  </label>
                  <span className="text-xs font-medium text-amber-400">
                    {localPrefs.humor === 0
                      ? 'Nenhum (100% Direto)'
                      : localPrefs.humor === 1
                      ? 'Moderado (Natural)'
                      : localPrefs.humor === 2
                      ? 'Descontraído'
                      : 'Amigo'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { val: 0, label: 'Sério' },
                    { val: 1, label: 'Equilibrado' },
                    { val: 2, label: 'Descontraído' },
                    { val: 3, label: 'Amigão' }
                  ].map((h) => (
                    <button
                      key={h.val}
                      type="button"
                      onClick={() => setLocalPrefs({ ...localPrefs, humor: h.val as any })}
                      className={`py-2 rounded-xl text-xs font-medium border transition ${
                        localPrefs.humor === h.val
                          ? 'border-amber-500 bg-amber-950/30 text-amber-300 font-bold'
                          : 'border-[#272736] bg-[#171722] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  * Importante: Em situações de emergência, saúde, documentos ou pressa, o humor é 100% desativado pelo Titi.
                </p>
              </div>

              {/* Modos de Atuação */}
              <div className="space-y-3">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Modo de Vida Ativo
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: 'casa', label: 'Modo Casa', desc: 'Objetos domésticos e rotina', icon: Home, color: 'text-amber-400' },
                    { id: 'trabalho', label: 'Modo Trabalho', desc: 'Prazos e documentos', icon: Briefcase, color: 'text-blue-400' },
                    { id: 'viagem', label: 'Modo Viagem', desc: 'Malas, voos e reservas', icon: Plane, color: 'text-emerald-400' },
                    { id: 'foco', label: 'Modo Foco', desc: 'Respostas curtas e sem ruído', icon: Zap, color: 'text-red-400' },
                    { id: 'zen', label: 'Modo Zen', desc: 'Ritmo suave e acolhedor', icon: Leaf, color: 'text-teal-400' },
                    { id: 'amigo', label: 'Modo Amigo', desc: 'Espontâneo e informal', icon: HeartHandshake, color: 'text-purple-400' }
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = localPrefs.mode === m.id;
                    return (
                      <div
                        key={m.id}
                        onClick={() => setLocalPrefs({ ...localPrefs, mode: m.id as any })}
                        className={`p-3 rounded-xl border cursor-pointer transition flex flex-col justify-between ${
                          active
                            ? 'border-purple-500 bg-purple-950/25 text-white'
                            : 'border-[#272736] bg-[#171722] text-slate-400 hover:border-[#3a3a4c]'
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <Icon className={`w-4 h-4 ${m.color}`} />
                          <span className="font-semibold text-xs text-white">{m.label}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 leading-tight">{m.desc}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#23232c] flex items-center justify-between bg-[#16161d]">
          <div className="text-xs text-slate-400">
            Voz ativa: <strong className="text-purple-300">{localPrefs.voice}</strong> ({localPrefs.speed}x)
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#252533] hover:bg-[#323246] text-xs font-medium text-slate-300 transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSaveAndClose}
              className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white transition shadow-lg shadow-purple-900/30 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Salvar Preferências
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
