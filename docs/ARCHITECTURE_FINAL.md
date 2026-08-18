# Arquitetura Final Consolidada — Hey Titi (V12)

**Data:** 18 de Agosto de 2026  
**Status:** Arquitetura Unificada e Pronta para a Fase de Voz V12

---

## 1. Visão Geral do Sistema

O **Hey Titi** possui uma arquitetura desacoplada, moderna e linear:

```
[FRONTEND ÚNICO] (/src/)
       │  (Vite + React 19 + Tailwind CSS)
       ▼
[SERVIDOR / API ÚNICO] (/server.ts)
       │  (Express 5 + Vite Middleware em dev / Static em prod)
       ▼
[CONFIGURAÇÃO CENTRAL] (services/api/src/config.ts)
       │
       ├───────────────────────────────────────────────┐
       ▼                                               ▼
[CORE DO TITI]                                  [PROVEDORES EXTERNOS]
(/services/api/src/core/)                       • AI: Google Gemini (3.7 Flash / Vision)
• TitiCoreOrchestrator                          • Voice: ElevenLabs (TTS / Scribe STT)
• ContextEngine & State
• IntentEngine & Parser
• MemoryEngine (Associações & Busca)
• EntityEngine & Fonética BR
• TemporalEngine (Datas Relativas)
• PersonalityEngine & Modos
• HumorEngine & EmotionEngine
• ToolRegistry (Calculadora, Lembretes)
       │
       ▼
[REPOSITÓRIO DE MEMÓRIA]
• LocalMemoryRepository (Gravação local em JSON atômico)
• SupabaseMemoryRepository (Postgres na nuvem quando configurado)
```

---

## 2. Especificação dos Componentes

### 2.1. Frontend Oficial
- **Localização:** `/src/`
- **Ponto de Entrada:** `/index.html` → `/src/main.tsx`
- **Componente Central:** `/src/App.tsx`
- **Módulos do Cliente:**
  - `src/components/OrganicOrb.tsx`: Visualizador e orbe orgânico de estados (ouvindo, pensando, falando).
  - `src/components/PreferencesModal.tsx`: Controle de personalidades, modos (casa, trabalho, amigo, viagem) e seleção de vozes neurais.
  - `src/components/LifeGraph.tsx`: Grafo visual interativo de conexões de memória.
  - `src/components/WorldExplorer.tsx`: Painel "Meu Mundo" com categorização inteligente de itens e locais.
  - `src/components/RemindersPanel.tsx`: Gerenciamento de lembretes ativos e recorrentes.
  - `src/components/TransparencyModal.tsx`: Hub de transparência e auditoria de intenções do agente.
  - `src/audio/VoiceProvider.ts`: Gerenciador de microfone, reprodução Web Audio / HTML5 Audio e interrupção imediata (*barge-in*).

### 2.2. Servidor Oficial
- **Localização:** `/server.ts`
- **Porta:** 3000 (com suporte a configuração por `PORT` e tratamento elegante de colisão `EADDRINUSE`).
- **Responsabilidades:**
  - Expor rotas padronizadas `/api/*`.
  - Integrar o middleware do Vite em desenvolvimento.
  - Servir arquivos estáticos em produção (`dist/`).
  - Proteger e isolar todas as chaves secretas de API no ambiente do servidor.

### 2.3. Configuração Central
- **Localização:** `/services/api/src/config.ts`
- **Responsabilidades:**
  - Única fonte de verdade para variáveis de ambiente (`PORT`, `LOCAL_MODE`, `GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, etc.).
  - Validação tipada de chaves e parâmetros de execução.

### 2.4. Core do Titi
- **Localização:** `/services/api/src/core/`
- **Orquestrador:** `TitiCoreOrchestrator` centraliza o pipeline de interpretação da mensagem, classificação de intenções, consulta ou gravação de memória, avaliação de humor/personalidade e formatação de resposta.
- **Engenharia de Memória:** Busca determinística por sinônimos brasileiros, proximidade fonética e histórico de deslocamento de objetos (`previous_locations`).

### 2.5. Provedores de IA & Voz (External Providers)
- **AI Provider:** `GeminiAIProvider` (`gemini-3.7-flash` para síntese e raciocínio contextual, `gemini-3.1-flash-lite-image` para fotos).
- **Voice Provider:** `ElevenLabsVoiceService` (`eleven_flash_v2_5` para TTS primário, `scribe_v2` para STT) com fallback para `Gemini Neural TTS` e `Web Speech API`.

### 2.6. Repositório de Persistência
- **Local:** `LocalMemoryRepository` com persistência em `services/api/data/hey-titi.json`.
- **Nuvem:** `SupabaseMemoryRepository` com persistência em PostgreSQL.

---

## 3. Guia de Execução & Comandos

### Desenvolvimento
```bash
npm run dev
```
Inicia o servidor na porta 3000 com HMR/Vite integrado.

### Build de Produção
```bash
npm run build
```
Gera os bundles de frontend (`dist/index.html`) e backend (`dist/server.cjs`).

### Diagnóstico do Sistema
```bash
npm run doctor
```
Executa a validação completa de dependências, ambiente, IA, ElevenLabs, memória e frontend.

### Suíte de Testes
```bash
npm test
```
Executa em cascata:
1. `npm run test:arch`: Verificação estrutural da arquitetura unificada.
2. `npm run test:core`: Bateria completa de 21 asserções do orquestrador, ferramentas e personalidade.
3. `npm run smoke`: 15 testes de fumaça e comportamento humano.
