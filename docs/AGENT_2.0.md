# Hey Titi — Agent 2.0 Architecture Documentation

## 1. Visão Geral

O **Agent 2.0** do Hey Titi evolui o sistema de um orquestrador de intenção única para um **Agente Orquestrador Multietapas com Planejador e Executor Dedicados**.

### Ciclo de Vida da Requisição:
```
Mensagem do Usuário
       │
       ▼
Carregamento de Contexto (Memórias, Preferências, Turnos)
       │
       ▼
AgentPlanner (Decomposição em Plano Estruturado)
       │
       ▼
Plano de Execução (PlanStep[])
       │
       ▼
AgentExecutor (Execução Sequencial, Resolução de Dependências, Isolamento de Falhas)
       │
       ├──► Ferramentas (ToolRegistry: time, calc, memory, reminder, calendar, overview)
       ├──► Persistência (MemoryRepository)
       └──► Gestão de Confirmação (ações destrutivas)
       │
       ▼
Sintetizador de Resposta (Gemini AI / PersonalityEngine)
       │
       ▼
Resposta Final Clara, Precisa e sem Alucinações
```

---

## 2. Componentes Centrais

### 2.1 `AgentPlanner` (`services/api/src/core/agentPlanner.ts`)
Responsável por interpretar a mensagem do usuário e o contexto ativo para construir um `ExecutionPlan`.

- **Decomposição Monotarefa**: Mapeia consultas simples para ferramentas diretas (`time.get`, `calculator.calc`, `memory.search`, `memory.create`, `memory.update`, `reminder.create`, `overview.get`).
- **Decomposição Multietapas Compostas**:
  - **Fluxo Crítico Reunião + Lembrete + Contato**: Divide pedidos como *"Titi, amanhã eu tenho uma reunião com o João às 15h. Me lembra uma hora antes e guarda que o João é meu fornecedor"* em 4 etapas encadeadas (`calendar.create`, `reminder.create`, `memory.search`, `memory.create`/`update`).
  - **Memória + Lembrete**: Ex: *"Meu carro é um Civic. Me lembra amanhã às 9 de olhar o seguro"*.
  - **Busca + Lembrete Contextualizado**: Ex: *"Qual é meu carro e me lembra amanhã de olhar o seguro"*.
- **Conversação Direta (CHAT)**: Mensagens conceituais (ex: *"O que é inteligência artificial?"*) geram planos com 0 etapas de ferramenta, sendo tratadas pelo modelo conversacional.

### 2.2 `AgentExecutor` (`services/api/src/core/agentExecutor.ts`)
Responsável por executar os passos do plano com segurança e rastreabilidade:

- **Resolução de Dependências (`dependsOn`)**: Passa resultados de etapas anteriores (ex: dados de um veículo encontrado na busca) para enriquecer etapas subsequentes.
- **Isolamento de Falhas**: Se uma etapa falhar, etapas que não dependem dela continuam sendo executadas. O status do plano torna-se `partial` ou `failed` e o agente relata com transparência.
- **Pausa para Confirmação (`waiting_confirmation`)**: Ações destrutivas como exclusão de memória ou cancelamento de lembrete pausam a execução e solicitam confirmação explícita ao usuário.

### 2.3 `AgentOrchestrator` (`services/api/src/core/agentOrchestrator.ts`)
Coordena todo o fluxo, mantém histórico de planos em memória, atualiza repositório e contexto, e sintetiza a resposta final.

---

## 3. Catálogo de Ferramentas Registradas

| Ferramenta | Descrição | Confirmação |
|---|---|:---:|
| `time.get` | Retorna horário e data atual do sistema | Não |
| `calculator.calc` | Avalia expressões matemáticas com segurança | Não |
| `memory.search` | Busca memórias por termo, local ou histórico | Não |
| `memory.create` | Cria nova memória semântica | Não |
| `memory.update` | Atualiza memória existente ou localização | Não |
| `memory.delete` | Exclui definitivamente uma memória | **Sim** |
| `reminder.create` | Cria lembrete com data/hora calculada | Não |
| `reminder.cancel` | Cancela lembrete agendado | **Sim** |
| `calendar.create` | Registra compromissos/reuniões na agenda | Não |
| `overview.get` | Consolida resumo de tarefas, lembretes e eventos da semana | Não |

---

## 4. Estados do Plano (`PlanStatus`)

- `planning`: Plano em fase de estruturação.
- `running`: Plano em execução ativa pelas ferramentas.
- `waiting_confirmation`: Pausado aguardando consentimento explícito do usuário.
- `completed`: Todas as etapas foram executadas com sucesso.
- `partial`: Parte das etapas executou com sucesso, mas houve falha ou cancelamento em etapas específicas.
- `failed`: Todas as etapas falharam ou houve erro impeditivo.

---

## 5. Validação Automatizada

Para rodar todos os testes do Agent 2.0:
```bash
node scripts/test-agent-2.mjs
```

### Cenários Cobertos:
1. `time.get` ("Que horas são?")
2. `calculator.calc` ("Quanto é 150 vezes 12?")
3. `memory.create` ("Meu carro é um Civic.")
4. `memory.search` ("Qual é meu carro?")
5. `memory.update` ("Agora meu carro é um Corolla.")
6. `reminder.create` ("Me lembra amanhã às 10 de ligar para João.")
7. Memória + Lembrete ("Meu carro é um Civic. Me lembra amanhã às 9 de olhar o seguro.")
8. Busca + Lembrete Contextualizado ("Qual é meu carro e me lembra amanhã de olhar o seguro.")
9. Panorama da Semana ("Me diz o que preciso resolver essa semana.")
10. Conversação Aberta ("O que é inteligência artificial?")
11. Isolamento de Falha e Honestidade
12. Confirmação Obrigatória em Ação Destrutiva
13. **Teste Crítico**: Reunião com João às 15h + Lembrete 1h antes (14h) + Relação João fornecedor.
