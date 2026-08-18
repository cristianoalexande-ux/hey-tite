# HEY TITI — Assistente Pessoal & Segundo Cérebro (V12)

O **Hey Titi** é um assistente pessoal inteligente, humano, natural e brasileiro projetado para ser o seu **segundo cérebro**. Ele armazena, organiza, atualiza e recupera informações, documentos, objetos, ideias e lembretes do seu dia a dia por voz e texto.

---

## 🏛️ Arquitetura do Sistema

```
┌────────────────────────────────────────────────────────────────────────┐
│                   FRONTEND OFICIAL (Vite + React 19)                   │
│         /src/App.tsx  •  /src/audio/VoiceProvider.ts  •  /src/components │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / JSON / Multipart
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 BACKEND / SERVIDOR OFICIAL (Express 5)                 │
│                               /server.ts                               │
│                                   │                                    │
│   ┌───────────────────────────────┴────────────────────────────────┐   │
│   ▼                                                                ▼   │
│ ┌─────────────────────────────┐                  ┌───────────────────┐ │
│ │    TitiCoreOrchestrator     │                  │    VoiceEngine    │ │
│ ├─────────────────────────────┤                  ├───────────────────┤ │
│ │ • Context & State Engine    │                  │ • ElevenLabs TTS  │ │
│ │ • Intent & Entity Engine    │                  │ • ElevenLabs STT  │ │
│ │ • Truth Memory Engine       │                  │ • Gemini Neural   │ │
│ │ • Tool Registry             │                  │ • Audio Cues      │ │
│ └──────────────┬──────────────┘                  └───────────────────┘ │
│                │                                                       │
│                ▼                                                       │
│ ┌─────────────────────────────┐                                        │
│ │      MemoryRepository       │                                        │
│ ├─────────────────────────────┤                                        │
│ │ • Local JSON Atômico        │                                        │
│ │ • Supabase Postgres         │                                        │
│ └─────────────────────────────┘                                        │
└────────────────────────────────────────────────────────────────────────┘
```

- **Inteligência Artificial (Cérebro Principal):** Google Gemini (`gemini-3.7-flash` para raciocínio e chat, `gemini-3.1-flash-lite-image` para memória visual de fotos).
- **Voz & Fala (Áudio Principal):** ElevenLabs TTS (`eleven_flash_v2_5`) e ElevenLabs Scribe STT (`scribe_v2`) para transcrição e fala com naturalidade ultra-realista.
- **Voz Fallback:** Gemini Neural TTS (`gemini-3.1-flash-tts-preview`) e Web Speech API no navegador.
- **Núcleo de Memória:** Motor determinístico do Segundo Cérebro (entidades, normalização fonética brasileira, cálculo de relevância, preservação de histórico cronológico de localizações, detecção de ambiguidade).
- **Persistência:** Modo Local Atômico (`services/api/data/hey-titi.json`) por padrão ou Supabase Postgres quando configurado.

---

## 🚀 Como Executar

### 1. Instalação de Dependências
```bash
npm install
```

### 2. Diagnóstico do Ambiente (Doctor)
Execute o assistente de diagnóstico para verificar se tudo está em ordem:
```bash
npm run doctor
```

### 3. Modo de Desenvolvimento
Inicia o servidor Express com o frontend React integrado no mesmo processo:
```bash
npm run dev
```
Acesse a aplicação em: `http://localhost:3000`

### 4. Build de Produção
```bash
npm run build
npm start
```

---

## 🧪 Testes & Validação

```bash
# Executa todos os testes (arquitetura, smoke e engine)
npm test

# Teste específico de arquitetura
npm run test:arch

# Teste de fumaça (15 verificações de naturalidade e comportamento)
npm run smoke

# Teste completo do core do orquestrador (21 verificações)
npm run test:core

# Validação estática de tipos
npm run lint
```

---

## ⚙️ Variáveis de Ambiente (`.env`)

Copie o `.env.example` para `.env` e configure conforme sua necessidade:

```env
# Servidor & Execução
PORT=3000
LOCAL_MODE=true

# Google Gemini (IA Principal)
GEMINI_API_KEY=sua_chave_gemini_aqui

# ElevenLabs (Voz Principal)
ELEVENLABS_API_KEY=sua_chave_elevenlabs_aqui
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM

# Supabase (Persistência em Nuvem Opcional)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

*Nota: Em `LOCAL_MODE=true`, o Hey Titi funciona 100% offline para gravação e recuperação de memórias, mesmo sem conexão externa.*

---

## 💡 Princípios Fundamentais do Titi

1. **Entender a intenção antes de responder:** Distingue armazenamento factual de consultas, ideias rápidas ou lembretes.
2. **Humor e empatia como tempero:** Adaptação dinâmica ao tom do usuário (urgência, trabalho, casa, viagem).
3. **Respostas diretas e naturais:** Responde sem jargões técnicos ou explicações sobre bancos de dados.
4. **Respeito absoluto aos fatos:** Nunca inventa localizações ou dados não cadastrados.
5. **Segurança de chaves:** Chaves de API permanecem estritamente no backend.
