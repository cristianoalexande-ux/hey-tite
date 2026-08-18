# Registro de Itens Legados e Consolidação Arquitetural (PROMPT 2)

**Data:** 18 de Agosto de 2026  
**Status:** Arquitetura Unificada e Consolidada

Este documento registra a análise detalhada de todos os arquivos legados identificados no projeto Hey Titi, os motivos de sua desativação/remoção do fluxo principal e a comprovação de não-utilização.

---

## 1. Tabela de Análise e Desativação

| Arquivo / Diretório | Função Anterior | Onde Era Utilizado | Motivo da Desativação | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/apps/web/` (`App.tsx`, `main.tsx`, `package.json`) | Frontend secundário de monorepo legado | Antigo workspace monorepo desconectado do build | O frontend oficial ativo e completo reside em `/src/` (`App.tsx`, `main.tsx`, `components/*`, `audio/*`), servido diretamente pelo Vite através do `/index.html` raiz. `/apps/web` continha uma versão simplificada e sem os módulos V12 (OrganicOrb, LifeGraph, WorldExplorer, etc.). | Desativado / Isolado do build principal |
| `/services/api/src/server.ts` | Servidor Express v10 legado (OpenAI / Porta 3333) | Antigo script monorepo | O servidor oficial e unificado é o `/server.ts` na raiz, operando na porta 3000 com Express 5, Gemini V12, ElevenLabs TTS/STT, repositórios de memória e Vite middleware integrado. | Desativado / Substituído por `/server.ts` |
| `/services/api/package.json` | Manifest de dependências do sub-pacote api | Antigo monorepo npm workspaces | O repositório opera com um único `package.json` unificado na raiz que gerencia todas as dependências do frontend e backend. | Desativado |
| `scripts/doctor.mjs` (versão v10) | Script de diagnóstico legado | CLI de verificação antiga | Verificava chaves da OpenAI e arquivos do monorepo antigo. Foi reescrito para auditar Gemini, ElevenLabs, Voice ID, Memória, Servidor e Frontend real. | Atualizado e Consolidado |
| `scripts/dev.mjs` (versão v10) | Script spawn para `dev:api` e `dev:web` | `npm run dev` antigo | O fluxo de desenvolvimento oficial agora executa diretamente `tsx server.ts`, unificando frontend e backend em um único processo. | Atualizado e Consolidado |

---

## 2. Comprovação de Não-Impacto

1. **Build do Frontend:** O Vite compila exclusivamente a partir de `/index.html` e `/src/main.tsx`, gerando os artefatos estáticos em `dist/`.
2. **Build do Backend:** O `esbuild` compila exclusivamente `/server.ts` e suas dependências em `/services/api/src/core/*` e `/services/api/src/config.ts` para `dist/server.cjs`.
3. **Testes Unitários e de Fumaça:** Todos os testes (`test:arch`, `test:core`, `smoke`) executam contra o core oficial em `/services/api/src/core/` e `/services/api/src/config.ts`.
