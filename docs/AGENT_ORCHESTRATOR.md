# Hey Titi — Agent Orchestrator

O **AgentOrchestrator** é a camada central de orquestração do Hey Titi (`services/api/src/core/agentOrchestrator.ts`). Ele unifica o processamento de mensagens de texto e voz, classificando a intenção do usuário, acionando ferramentas reais no `ToolRegistry` e gerando respostas honestas e naturais via Gemini ou Personality Engine, sem nunca simular ou inventar resultados de ferramentas.

---

## 1. Arquitetura do AgentOrchestrator

```
   [POST /api/chat] ou [Voz / STT]
                │
                ▼
      AgentOrchestrator.processMessage({ userId, message, source, isConfirmed })
                │
    ┌───────────┴──────────────────────────────┐
    │                                          │
    ▼                                          ▼
[ContextEngine]                        [MemoryRepository]
- Últimas mensagens                    - Memórias ativas
- Entidades ativas                     - Preferências do usuário
- Confirmações pendentes               - Histórico de locais
    │                                          │
    └───────────────────┬──────────────────────┘
                        │
                        ▼
              [classifyUserIntent]
                        │
      ┌─────────────────┴─────────────────┐
      ▼                                   ▼
[Intenção de Ferramenta]              [Conversa / CHAT]
(TIME, CALCULATOR, MEMORY_*,          - Gemini com contexto real
 REMINDER_*, HISTORY, TOOL)           - Sem alucinação
      │
      ▼
[ToolRegistry.executeToolIntent]
- time.get
- calculator.calc
- memory.search / create / update / delete
- reminder.create / cancel
      │
      ▼
[StructuredToolResult { ok, tool, data, error }]
      │
      ▼
[PersonalityEngine / Resposta Final]
- Respostas sem emojis
- Curto, natural, direto
- Ações destrutivas com confirmação
```

---

## 2. Ferramentas Integradas e Parâmetros

| Intenção | Ferramenta | Parâmetros | Descrição |
| :--- | :--- | :--- | :--- |
| `TIME` | `time.get` | `{}` | Retorna hora atual no fuso horário do Brasil (`pt-BR`, `America/Sao_Paulo`). |
| `CALCULATOR` | `calculator.calc` | `{ expression: string }` | Avalia expressões matemáticas (`20 + 25`, `150 * 12`, `20% de 500`, `200 / 4`). |
| `MEMORY_SEARCH` | `memory.search` | `{ query?: string, category?: string }` | Busca semântica e por entidades no repositório de memórias. |
| `MEMORY_CREATE` | `memory.create` | `Partial<CoreMemory>` | Registra nova memória com entidade, atributos, local e timestamp. |
| `MEMORY_UPDATE` | `memory.update` | `{ id: string, ...updates }` | Atualiza memória existente e armazena local anterior em `previous_locations`. |
| `MEMORY_DELETE` | `memory.delete` | `{ id: string, subject?: string }` | Exclui memória (requer confirmação explícita do usuário). |
| `REMINDER_CREATE` | `reminder.create` | `{ content: string, reminderAt?: string }` | Cria lembrete agendado no formato ISO-8601. |
| `REMINDER_CANCEL` | `reminder.cancel` | `{ id?: string, content?: string }` | Cancela ou conclui lembrete pendente (com confirmação se destrutivo). |

---

## 3. Fluxo de Classificação, Execução e Resposta

1. **Recepção**: `AgentOrchestrator.processMessage(input)` recebe a mensagem do usuário (texto ou voz).
2. **Contexto & Confirmação**: Carrega o contexto conversacional (`ContextEngine`) e verifica se há uma confirmação pendente de ação destrutiva.
3. **Classificação**: O `classifyUserIntent` analisa o texto e identifica intenções temporais, matemáticas, memórias, lembretes ou bate-papo.
4. **Execução Segura de Ferramenta**: Se for uma intenção executável, o `ToolRegistry` processa a chamada diretamente no repositório ou motor de cálculo.
5. **Formatação da Resposta**: O resultado retornado pela ferramenta é repassado ao `PersonalityEngine` (ou Gemini) para formular uma resposta falada e escrita natural, direta e concisa.
6. **Persistência do Turno**: Registra o turno e áudio cue (`beep`, `double_beep`, `reminder_chime`) no contexto para continuidade do diálogo.

---

## 4. Regras de Confirmação para Ações Destrutivas

Operações de deleção de memória (`memory.delete`) ou cancelamento explícito de lembrete com impacto irreversível operam com confirmação em duas etapas:

1. Se `isConfirmed === false`:
   - A ferramenta retorna `{ requiresConfirmation: true, confirmationPrompt: "Você confirma a exclusão da memória sobre X?" }`.
   - O `ContextEngine` armazena o estado pendente `{ action: 'delete_memory', payload: { id: ... }, prompt: ... }`.
2. Na mensagem seguinte:
   - Se o usuário responde "sim", "confirmo", "pode apagar": o `AgentOrchestrator` executa a remoção e responde com confirmação de sucesso.
   - Se o usuário responde "não", "cancela", "deixa quieto": a operação é abortada sem alterações.

---

## 5. Exemplos de Chamadas e Retornos Estruturados

### Exemplo 1: Pergunta de Horário
**Mensagem:** `"Que horas são?"`
```json
{
  "text": "Agora são 12:49.",
  "answer": "Agora são 12:49.",
  "toolUsed": "time.get",
  "toolResult": {
    "ok": true,
    "tool": "time.get",
    "data": {
      "iso": "2026-08-18T15:49:00.000Z",
      "time": "12:49",
      "date": "18/08/2026",
      "timezone": "America/Sao_Paulo"
    }
  },
  "soundCue": "none",
  "intent": "TIME",
  "memories": []
}
```

### Exemplo 2: Cálculo Matemático
**Mensagem:** `"Quanto é 20 + 25?"`
```json
{
  "text": "Dá 45.",
  "answer": "Dá 45.",
  "toolUsed": "calculator.calc",
  "toolResult": {
    "ok": true,
    "tool": "calculator.calc",
    "data": {
      "expression": "20 + 25",
      "result": 45
    }
  },
  "soundCue": "none",
  "intent": "CALCULATOR",
  "memories": []
}
```

### Exemplo 3: Criação de Memória
**Mensagem:** `"Meu carro é um Civic."`
```json
{
  "text": "Guardei.",
  "answer": "Guardei.",
  "toolUsed": "memory.create",
  "toolResult": {
    "ok": true,
    "tool": "memory.create",
    "data": {
      "id": "mem_123",
      "userId": "user_abc",
      "subject": "carro",
      "content": "Meu carro é um Civic.",
      "type": "vehicle",
      "category": "veiculo",
      "status": "active"
    }
  },
  "memoryUpdated": true,
  "saved": true,
  "soundCue": "beep",
  "intent": "MEMORY_CREATE",
  "memories": [ ... ]
}
```

### Exemplo 4: Busca de Memória
**Mensagem:** `"Qual é meu carro?"`
```json
{
  "text": "Seu carro é um Civic está cadastrado.",
  "answer": "Seu carro é um Civic está cadastrado.",
  "toolUsed": "memory.search",
  "toolResult": {
    "ok": true,
    "tool": "memory.search",
    "data": [ ... ]
  },
  "soundCue": "none",
  "intent": "MEMORY_SEARCH",
  "memories": [ ... ]
}
```
