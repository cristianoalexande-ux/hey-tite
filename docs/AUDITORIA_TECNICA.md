# 🔍 Relatório de Auditoria Técnica — Hey Titi Agent V12

**Data:** 18 de Agosto de 2026  
**Projeto:** Hey Titi — Assistente Pessoal Brasileiro de Memória & Voz  
**Versão Base:** 10.0.0 → 12.0.0  

---

## 1. O que já funciona

- **Orquestrador Central (`services/api/src/core/orchestrator.ts`)**: Fluxo de processamento de linguagem natural com roteamento de intenções, categorização automática, memória de curto prazo e geração de respostas humanas em português brasileiro.
- **Repositório de Memória Local & Supabase (`services/api/src/core/repository.ts`)**: Persistência desacoplada em disco (`data/local-store.json`) e suporte a Supabase PostgreSQL.
- **Histórico Completo de Localizações**: Rastreamento de localização anterior (`previous_locations`, `history` com timestamps e ações de `create`, `update`, `relocate`).
- **Engenharia de Personalidade & Anti-Repetição (`personalityEngine.ts`, `antiRepetitionEngine.ts`, `humorEngine.ts`, `emotionEngine.ts`)**: Detecção de pressa/urgência, bloqueio estrito de humor em emergências/saúde/documentos e alternância de vocabulário brasileiro.
- **Suíte de Testes de Fumaça (`services/api/src/smoke.ts`)**: 15 testes cobrindo memória, continuidade de pronomes, correção amigável, humor contextual, fonética e segurança de ferramentas.
- **Segurança de Ferramentas (`toolRegistry.ts`)**: Confirmação obrigatória para ações destrutivas (`memory.delete`, `memory.clear_all`).
- **Análise de Imagens com Visão Computacional**: Processamento de fotos de objetos no backend via Gemini Vision.
- **Explorador "Meu Mundo", LifeGraph e Inbox**: Visualização por categorias, locais, grafo de conexões e ideias salvas.

---

## 2. O que está incompleto

- **Integração com ElevenLabs**:
  - Faltava o provedor oficial ElevenLabs para TTS e STT (Scribe).
  - A API de voz dependia exclusivamente de endpoints Gemini TTS ou fallback para Web Speech API, sem suporte nativo a `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_TTS_MODEL` e `ELEVENLABS_STT_MODEL`.
- **Listagem Real de Vozes (`/api/voice/voices`)**:
  - As listas de vozes no frontend continham presets estáticos sem consultar a API da ElevenLabs quando a chave estivesse configurada.
- **Transcrição de Voz no Servidor (`/api/voice/transcribe`)**:
  - Não havia endpoint multipart para envio de áudio do microfone do usuário para transcrição neural de alta precisão via ElevenLabs Scribe STT.
- **Scripts de Diagnóstico (`doctor.mjs` e `test-voice.mjs`)**:
  - `doctor.mjs` continha referências antigas a pastas inexistentes (`apps/web`, `services/api/package.json`).
  - Faltava o script dedicado `scripts/test-voice.mjs` e o comando `npm run test:voice`.

---

## 3. O que está duplicado ou legado

- **Arquivos de Servidor Legados**:
  - `services/api/src/server.ts` mantinha rotas antigas com OpenAI que não correspondiam ao servidor unificado de produção `server.ts`.
- **Dicionário Fonético BR (`cleanTextForSpeech`)**:
  - Existia duplicação da lógica de limpeza de texto em `src/audio/VoiceProvider.ts` e `services/api/src/core/voiceEngine.ts`.

---

## 4. O que pode causar bugs

- **Estado do Microfone e Reconhecimento Contínuo**:
  - Risco de o botão de microfone travar no estado "ouvindo" se o navegador revogar permissões, interromper a gravação de áudio ou se múltiplos listeners forem anexados sem cleanup.
- **Troca Silenciosa de Voz**:
  - Se um Voice ID customizado for selecionado sem configuração válida, não deve haver fallback silencioso enganando o usuário.

---

## 5. Problemas de Arquitetura

- **Pipeline de Voz Fragmentado**:
  - O fluxo entre captura de áudio (STT), núcleo de raciocínio (Core) e sintetizador (TTS) necessitava de uma abstração única e desacoplada (`VoiceProviderService` no backend e `VoiceProvider` no cliente).
- **Tratamento de Portas e Inicialização**:
  - O servidor precisa tratar portas ocupadas (fallback seguro de 3000 para 3001 em ambiente local sem travar).

---

## 6. Problemas de Voz

- **Fidelidade do Voice ID**:
  - O Voice ID selecionado na UI precisa ser garantidamente transmitido e consumido pelo backend na síntese e nos testes de áudio.

---

## 7. Problemas de Microfone

- **Gerenciamento de Recursos de Áudio**:
  - Necessidade de garantir que `MediaStream` e `MediaRecorder` sejam encerrados imediatamente após o uso para liberar o microfone do sistema operacional.

---

## 8. Problemas de Memória

- **Resolução de Conflitos Temporais & Histórico**:
  - Ao perguntar "Onde ela estava antes?", o sistema deve consultar a lista de `previous_locations` de forma confiável e responder em português fluido.

---

## 9. Problemas de UX

- **Transparência de Provedor**:
  - O usuário deve saber exatamente qual provedor de voz está ativo (ElevenLabs, Gemini Neural ou Navegador) e ter feedback visual imediato para: *ouvindo*, *processando*, *pensando*, *falando*.
- **Interrupção de Fala (Barge-in / Parar Voz)**:
  - Botão explícito e ação de interrupção que silencie instantaneamente qualquer áudio em reprodução.

---

## 10. Problemas de Segurança

- **Proteção de Segredos**:
  - `ELEVENLABS_API_KEY`, `GEMINI_API_KEY` e chaves do Supabase nunca devem vazar para o frontend, respostas JSON ou logs de erro.
- **Sanitização de Ferramentas**:
  - O `ToolRegistry` não executa comandos arbitrários e valida todos os parâmetros recebidos.

---

## 11. Problemas para Produção

- **Scripts de Build e Verificação**:
  - O comando `npm run build` deve compilar perfeitamente o frontend via Vite e o backend via esbuild em `dist/server.cjs`.
  - TypeScript deve compilar sem nenhum erro em `npm run lint`.

---

## 12. Plano de Correção & Implementação

1. **Backend — ElevenLabs & Voice Engine Unificado**:
   - Implementar `ElevenLabsVoiceService` com `listVoices()`, `synthesize()`, `transcribe()` (Scribe STT) e `validateVoice()`.
   - Adicionar rotas `/api/voice/voices`, `/api/voice/synthesize`, `/api/voice/transcribe`, `/api/voices/test` e `/api/health`.
2. **Frontend — Pipeline de Voz & Microfone Robusto**:
   - Atualizar `src/audio/VoiceProvider.ts` e `src/App.tsx` com máquina de estados clara (`idle`, `requesting_permission`, `recording`, `processing`, `transcribing`, `thinking`, `speaking`, `interrupted`, `error`).
   - Gravação multipart para STT e suporte a fallback com indicação clara.
3. **Preferências de Voz**:
   - Carregamento de vozes reais da ElevenLabs no modal com preview individual por Voice ID real.
4. **Scripts de Teste & Diagnóstico**:
   - Atualizar `scripts/doctor.mjs` (`npm run doctor`).
   - Criar `scripts/test-voice.mjs` (`npm run test:voice`).
   - Manter `npm run smoke` com 100% de aprovação.
5. **Documentação & Relatório Final**:
   - Atualizar `.env.example`.
   - Gerar `docs/FINAL_REPORT.md`.
