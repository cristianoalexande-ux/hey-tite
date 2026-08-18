# AUDITORIA TÉCNICA COMPLETA — HEY TITI V12

**Data:** 18 de Agosto de 2026  
**Status do Projeto:** Transição para Assistente Pessoal Humano, Natural e Brasileiro V12  
**Versão Atual:** 10.0.0 (Base evolutiva)

---

## 1. RESUMO EXECUTIVO & DIAGNÓSTICO GERAL

O projeto **Hey Titi** possui uma base arquitetural rica e orientada a assistente pessoal com memória de segundo cérebro, porém apresentava vestígios de uma estrutura bifurcada proveniente de migrações anteriores (monorepo com `apps/web` e `services/api` vs. servidor Express integrado na raiz).

A auditoria identificou com precisão:
- Qual frontend e backend estão em execução ativa;
- Fontes de duplicidade de código;
- O ciclo de vida de voz (STT -> Intenção/Memória -> Resposta -> TTS);
- Os motivos exatos pelos quais uma voz configurada poderia reproduzir outra;
- Falhas potenciais no gerenciamento de microfone, persistência e segurança.

---

## 2. AUDITORIA DETALHADA (OS 16 PONTOS FUNDAMENTAIS)

### 1. Qual Frontend Realmente Está Sendo Usado?
- **Frontend Ativo:** `/src/` (`/src/main.tsx`, `/src/App.tsx`, `/src/components/*`, `/src/audio/VoiceProvider.ts`).
  - O arquivo raiz `/index.html` carrega diretamente `<script type="module" src="/src/main.tsx"></script>`.
  - O `/server.ts` utiliza o middleware do Vite configurado na raiz (`process.cwd()`), servindo o código em `/src/`.
- **Frontend Legado / Inativo:** `/apps/web/` (resquício de tentativa de monorepo, desvinculado do build principal).

### 2. Qual Servidor Realmente Está Sendo Usado?
- **Servidor Ativo:** `/server.ts` (na raiz do repositório).
  - Executado via `npm run dev` (`tsx server.ts`) e `npm start` (`node dist/server.cjs`).
  - Roda na porta `3000` (porta obrigatória e padronizada).
  - Integra Express 5, Vite Middleware, `TitiCoreOrchestrator`, `VoiceEngine`, `ElevenLabsVoiceService`, `GeminiAIProvider` e repositórios de memória (`LocalMemoryRepository` e `SupabaseMemoryRepository`).
- **Servidor Legado / Inativo:** `/services/api/src/server.ts` (servidor antigo v10 que apontava para OpenAI na porta 3333).

### 3. Código Duplicado Identificado
1. **Motores de Memória:**
   - `/services/api/src/memoryEngine.ts` (legado) vs `/services/api/src/core/memoryEngine.ts` + `/services/api/src/core/entityEngine.ts` (módulos modernos v12).
2. **Servidores Express:**
   - `/services/api/src/server.ts` (legado) vs `/server.ts` (ativo).
3. **Aplicações React:**
   - `/apps/web/src/App.tsx` (legado) vs `/src/App.tsx` (ativo).
4. **Limpeza Fonética de Voz:**
   - `cleanTextForSpeech` presente tanto em `/src/audio/VoiceProvider.ts` quanto em `/services/api/src/core/voiceEngine.ts`.
5. **Tipos e Interfaces:**
   - `/src/types.ts` vs `/services/api/src/core/types.ts`.

### 4. Servidores e Scripts Antigos/Legados
- `/services/api/src/server.ts` (antigo backend OpenAI).
- `/scripts/doctor.mjs`, `/scripts/dev.mjs`, `/scripts/smoke.mjs` (scripts monorepo que tentam verificar OpenAI e pastas legadas).

### 5. Entradas e Saídas do Sistema de Voz
- **Entradas de Áudio (STT - Speech to Text):**
  1. *ElevenLabs Scribe STT*: Gravação via `MediaRecorder` no navegador -> envio de multipart/form-data para `POST /api/voice/transcribe` -> `ElevenLabsVoiceService.transcribe()` (modelo `scribe_v2`).
  2. *Web Speech Recognition*: Fallback nativo no navegador (`webkitSpeechRecognition`) quando a gravação/servidor não estiverem disponíveis.
- **Saídas de Áudio (TTS - Text to Speech):**
  1. *ElevenLabs TTS (Primário)*: Requisição `POST /api/voice/synthesize` -> `VoiceEngine.synthesize()` -> `ElevenLabsVoiceService.synthesize()` (retorna áudio MP3 em Base64 para tag `<audio>`).
  2. *Gemini Neural TTS (Fallback Backend)*: Caso ElevenLabs não esteja configurada ou falhe, `GeminiAIProvider` gera áudio neural com vozes brasileiras (`gemini-3.1-flash-tts-preview`).
  3. *Web Speech API (Fallback Cliente)*: `window.speechSynthesis.speak()` caso ambos os servidores estejam sem conexão ou offline.
  4. *Audio Cues & Bips*: Síntese Web Audio API (`VoiceProvider.playBeep()`, `playDoubleBeep()`, `playReminderChime()`).

### 6. Dois ou Mais Caminhos Diferentes de TTS
- **Sim.** O sistema possui três camadas:
  1. ElevenLabs TTS API (remoto, voz ultra-realista).
  2. Gemini Neural TTS API (remoto, voz neural Google).
  3. Web Speech API (local, sintetizador do sistema operacional).
- **Risco identificado:** A falta de distinção de provedor no `voiceId` fazia com que um ID de voz do Gemini (ex: `Achird`) fosse enviado para o endpoint da ElevenLabs, gerando falha 404 e disparando o fallback silencioso para a voz local do computador.

### 7. Dois ou Mais Caminhos Diferentes de STT
- **Sim.**
  1. Backend ElevenLabs Scribe STT (`/api/voice/transcribe`).
  2. Frontend Web Speech Recognition (`webkitSpeechRecognition`).
- **Risco identificado:** Concorrência nos listeners de clique do microfone se o estado de gravação não for atômico.

### 8. Onde o Voice ID é Escolhido?
- No frontend, dentro do componente `src/components/PreferencesModal.tsx` na aba **Seleção de Vozes**.
- As preferências são salvas em `UserPreferences.voice` e persistidas no backend via `PUT /api/preferences`.

### 9. Onde o Voice ID é Enviado para o Backend?
- Durante o chat: Em `POST /api/chat` ou quando o frontend solicita síntese em `POST /api/voice/synthesize` com o corpo `{ text, voice, speed, mode }`.
- Durante o teste: Em `POST /api/voices/test` ou `POST /api/voice/synthesize`.

### 10. Onde o Voice ID Chega à ElevenLabs?
- No arquivo `services/api/src/core/elevenLabsService.ts`, dentro do método `synthesize(text, voiceId, options)`.
- É concatenado na URL: `https://api.elevenlabs.io/v1/text-to-speech/${actualVoiceId}` com o cabeçalho `xi-api-key`.

### 11. Por que uma Voz Escolhida Pode Acabar Reproduzindo Outra?
1. **Conflito de Provedores:** Selecionar um nome de voz do Gemini (ex: `Achird`, `Charon`) enquanto a `ELEVENLABS_API_KEY` está ativa. A ElevenLabs rejeita nomes textuais de outros provedores e o sistema usava a voz default (`21m00Tcm4TlvDq8ikWAM`) ou caía no Web Speech do navegador.
2. **Fallback Silencioso por Bloqueio de Autoplay:** O navegador bloqueia a reprodução de áudio se o usuário não tiver interagido com o DOM na sessão, forçando a chamada da Web Speech API.
3. **Preferência Não Propagada:** Se a chamada para `speak()` omitir o objeto de preferências, o sistema adota a voz padrão.

### 12. Problemas do Microfone
- Falta de suporte a MIME types alternativos no iOS Safari (`audio/mp4` em vez de `audio/webm;codecs=opus`).
- Ausência de cancelamento explícito dos tracks de áudio (`track.stop()`) em caso de interrupção abrupta, podendo manter o microfone aberto no sistema operacional.

### 13. Problemas da Memória
- Declarações compostas ("Guardei a chave no quarto e o passaporte na gaveta") exigem decomposição em múltiplas memórias independentes.
- O histórico de localizações (`previous_locations`) não pode sofrer sobrescrita ao atualizar a localização atual de um objeto.

### 14. Problemas de Persistência
- No modo local (`LOCAL_MODE=true`), a escrita no arquivo `hey-titi.json` precisa ser atômica (gravação em `.tmp` seguida de `renameSync`) para prevenir arquivos corrompidos se a aplicação for interrompida durante a escrita.
- No modo Supabase, faltava tratamento gracioso para quando o esquema do banco ainda não foi provisionado com as colunas novas da V12.

### 15. Problemas de UX
- Feedback visual de baixa latência durante o processamento do TTS e STT.
- Necessidade de interrupção instantânea ("Barge-in") com parada imediata de áudio ao clicar ou falar.

### 16. Problemas de Segurança
- As chaves de API (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) devem permanecer estritamente no backend.
- O upload de áudio para transcrição deve possuir limite de tamanho (15MB) e validação de tipo MIME.

---

## 3. ARQUITETURA ATUAL VS ARQUITETURA RECOMENDADA

```
========================= ARQUITETURA ATUAL (BIFURCADA) =========================
[Raiz] server.ts (Porta 3000) ──────► /src (Vite Frontend)
   │
   ├─► services/api/src/core/ (Orchestrator, ElevenLabs, VoiceEngine, Repository)
   │
   ├─► [ÓRFÃO] apps/web/ (Frontend React secundário)
   └─► [ÓRFÃO] services/api/src/server.ts (Servidor OpenAI legado)

======================== ARQUITETURA RECOMENDADA (LIMPA) ========================
┌───────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND (Vite + React 19)                      │
│   /src/App.tsx  •  /src/audio/VoiceProvider.ts  •  /src/components/*     │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │ HTTP / JSON / Multipart
                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                        BACKEND (Express 5 + Core Engine)                  │
│                                 /server.ts                                │
│                                      │                                    │
│   ┌──────────────────────────────────┴────────────────────────────────┐   │
│   ▼                                                                   ▼   │
│ ┌────────────────────────────┐                     ┌────────────────────┐ │
│ │    TitiCoreOrchestrator    │                     │    VoiceEngine     │ │
│ ├────────────────────────────┤                     ├────────────────────┤ │
│ │ • Context & State Engine   │                     │ • ElevenLabs TTS   │ │
│ │ • Intent & Entity Engine   │                     │ • ElevenLabs STT   │ │
│ │ • Truth Memory Engine      │                     │ • Gemini Neural    │ │
│ │ • Tool Registry            │                     │ • Audio Cues (Bip) │ │
│ └──────────────┬─────────────┘                     └────────────────────┘ │
│                │                                                          │
│                ▼                                                          │
│ ┌────────────────────────────┐                                            │
│ │      MemoryRepository      │                                            │
│ ├────────────────────────────┤                                            │
│ │ • Local JSON Atômico       │                                            │
│ │ • Supabase Postgres        │                                            │
│ └────────────────────────────┘                                            │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 4. MAPEAMENTO DE ARQUIVOS

### Arquivos Que Devem Permanecer e Ser Fortalecidos
| Arquivo | Função |
| :--- | :--- |
| `/server.ts` | Servidor principal com rotas unificadas de API e Vite middleware |
| `/src/App.tsx` | Aplicação cliente central com chat, voz e memórias |
| `/src/audio/VoiceProvider.ts` | Gerenciador de áudio, microfone, reprodução e interrupção no cliente |
| `/src/components/PreferencesModal.tsx` | Modal de seleção e teste real de vozes (ElevenLabs / Gemini) |
| `/src/types.ts` | Interfaces compartilhadas do cliente |
| `/services/api/src/core/orchestrator.ts` | Orquestrador de raciocínio, intenção e resposta do assistente |
| `/services/api/src/core/voiceEngine.ts` | Motor de voz com pipeline unificado |
| `/services/api/src/core/elevenLabsService.ts` | Integração com ElevenLabs TTS e Scribe STT |
| `/services/api/src/core/repository.ts` | Repositório de memórias com persistência local atômica e Supabase |
| `/services/api/src/core/memoryEngine.ts` | Motor de busca semântica, sinônimos e cálculo de relevância |
| `/services/api/src/core/contextEngine.ts` | Manutenção de contexto da conversa e estado do assistente |
| `/services/api/src/core/personalityEngine.ts`| Modos de personalidade brasileira e controle de humor |
| `/services/api/src/core/entityEngine.ts` | Dicionários, sinônimos e normalização fonética |
| `/services/api/src/core/temporalEngine.ts` | Resolução de datas relativas em português |
| `/services/api/src/core/graphEngine.ts` | Grafo de relações entre objetos e locais |
| `/services/api/src/core/intentEngine.ts` | Classificação de intenções e extração de memórias |
| `/services/api/src/core/toolRegistry.ts` | Registro e execução de ferramentas do assistente |

### Arquivos Duplicados / Legados que Devem Ser Desativados ou Removidos
1. `/services/api/src/server.ts` (substituído integralmente por `/server.ts`).
2. `/services/api/src/memoryEngine.ts` (substituído por `/services/api/src/core/memoryEngine.ts`).
3. `/apps/web/` (diretório órfão de monorepo legado).
4. `/scripts/doctor.mjs`, `/scripts/dev.mjs`, `/scripts/smoke.mjs` (scripts legados com OpenAI).

---

## 5. FLUXO DE VOZ ATUAL VS RECOMENDADO

### Fluxo Atual
1. Usuário clica no microfone -> Inicia `MediaRecorder` ou `SpeechRecognition`.
2. Transcrição recebida -> enviada via `POST /api/chat`.
3. Backend processa intenção com `TitiCoreOrchestrator`.
4. Resposta gerada -> Frontend solicita síntese com `POST /api/voice/synthesize`.
5. Se `voiceId` for incompatível com a chave ativa, fallback gerava voz genérica.

### Fluxo Recomendado (Implementado na V12)
1. **Detecção de Provedor & Capacidade:**
   - O backend informa explicitamente se a voz é da ElevenLabs, Gemini Neural ou Customizada.
2. **Entrada de Voz Robusta (STT):**
   - Suporte a múltiplos formatos (`audio/webm`, `audio/mp4`, `audio/wav`).
   - Envio direto para o ElevenLabs Scribe STT no backend, garantindo transcrição exata de termos brasileiros.
   - Fallback gracioso para Web Speech API se a chave não estiver presente.
3. **Síntese de Alta Fidelidade (TTS):**
   - A ElevenLabs recebe o `voiceId` real configurado na conta do usuário.
   - O Gemini Neural TTS atua como fallback imediato de alta qualidade.
   - Limpeza fonética prévia que remove ruídos de markdown e pronuncia siglas (*PIX, CPF, RG, CNH, CRLV, IPVA, Wi-Fi, GPS*).
4. **Interrupção Instantânea (Barge-in):**
   - Ao falar ou clicar em "Parar voz", qualquer stream de áudio ou sintetizador é interrompido em menos de 50ms.
