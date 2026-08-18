import { AgentOrchestrator } from '../services/api/src/core/agentOrchestrator.js';
import { LocalMemoryRepository } from '../services/api/src/core/repository.js';
import { ContextEngine } from '../services/api/src/core/contextEngine.js';
import { ToolRegistry } from '../services/api/src/core/toolRegistry.js';
import { PersonalityEngine } from '../services/api/src/core/personalityEngine.js';
import { VoiceEngine } from '../services/api/src/core/voiceEngine.js';
import { AgentPlanner } from '../services/api/src/core/agentPlanner.js';
import { AgentExecutor } from '../services/api/src/core/agentExecutor.js';

class MockOfflineAIProvider {
  isAvailable() {
    return false;
  }
  async generateNaturalResponse(message) {
    return `Resposta conversacional sobre: ${message}`;
  }
  async analyzePhoto() {
    return null;
  }
}

const testUserId = 'test-agent-2-user';
const repo = new LocalMemoryRepository();
const ctx = new ContextEngine();
const toolRegistry = new ToolRegistry();
const aiProvider = new MockOfflineAIProvider();
const personality = new PersonalityEngine();
const voiceEngine = new VoiceEngine();
const planner = new AgentPlanner();
const executor = new AgentExecutor();

const orchestrator = new AgentOrchestrator(
  repo,
  ctx,
  toolRegistry,
  aiProvider,
  personality,
  voiceEngine,
  planner,
  executor
);

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runAgent2Tests() {
  console.log('🚀 INICIANDO TESTES DO AGENT 2.0 (PLANNER / EXECUTOR / ORCHESTRATOR)...\n');
  await repo.clear(testUserId);
  ctx.clear(testUserId);

  // --- TESTE 1: time.get ---
  console.log('--- TESTE 1: time.get ---');
  const res1 = await orchestrator.processMessage(testUserId, 'Que horas são?');
  assert(res1.planStatus === 'completed' && (res1.toolUsed === 'time.get' || res1.text.toLowerCase().includes('são') || res1.text.toLowerCase().includes('agora')), '1. Consulta de horário executada');

  // --- TESTE 2: calculator.calc ---
  console.log('\n--- TESTE 2: calculator.calc ---');
  const res2 = await orchestrator.processMessage(testUserId, 'Quanto é 150 vezes 12?');
  assert(res2.planStatus === 'completed' && res2.text.includes('1800'), '2. Cálculo de 150 * 12 = 1800 executado');

  // --- TESTE 3: memory.create ---
  console.log('\n--- TESTE 3: memory.create ---');
  const res3 = await orchestrator.processMessage(testUserId, 'Meu carro é um Civic.');
  assert(res3.planStatus === 'completed' && res3.memoryUpdated === true, '3. Declaração de carro Civic salva');
  const memoriesAfter3 = await repo.list(testUserId);
  const carMem = memoriesAfter3.find(m => m.subject.toLowerCase().includes('carro') || m.content.toLowerCase().includes('civic'));
  assert(!!carMem, '3.1 Memória de carro persistida no repositório');

  // --- TESTE 4: memory.search ---
  console.log('\n--- TESTE 4: memory.search ---');
  const res4 = await orchestrator.processMessage(testUserId, 'Qual é meu carro?');
  assert(res4.text.toLowerCase().includes('civic'), '4. Busca de carro retorna Civic');

  // --- TESTE 5: memory.update ---
  console.log('\n--- TESTE 5: memory.update ---');
  const res5 = await orchestrator.processMessage(testUserId, 'Agora meu carro é um Corolla.');
  assert(res5.planStatus === 'completed' && (res5.updated === true || res5.memoryUpdated === true), '5. Atualização de carro para Corolla');
  const res5Search = await orchestrator.processMessage(testUserId, 'Qual é meu carro?');
  assert(res5Search.text.toLowerCase().includes('corolla'), '5.1 Busca após atualização retorna Corolla');

  // --- TESTE 6: reminder.create ---
  console.log('\n--- TESTE 6: reminder.create ---');
  const res6 = await orchestrator.processMessage(testUserId, 'Me lembra amanhã às 10 de ligar para João.');
  assert(res6.planStatus === 'completed' && res6.soundCue === 'reminder_chime', '6. Lembrete criado com som característico');

  // --- TESTE 7: COMPOSTO - MEMÓRIA + LEMBRETE ---
  console.log('\n--- TESTE 7: Composto - Memória + Lembrete ---');
  await repo.clear(testUserId);
  const res7 = await orchestrator.processMessage(testUserId, 'Meu carro é um Civic. Me lembra amanhã às 9 de olhar o seguro.');
  assert(res7.planStatus === 'completed', '7. Plano de 2 etapas concluído');
  assert(res7.planSteps && res7.planSteps.length === 2, '7.1 Decomposição gerou 2 etapas');
  const mem7 = await repo.list(testUserId);
  const car7 = mem7.find(m => m.subject.toLowerCase().includes('carro') || m.content.toLowerCase().includes('civic'));
  const rem7 = mem7.find(m => m.type === 'reminder' || m.reminder_at);
  assert(!!car7 && !!rem7, '7.2 Memória e lembrete ambos persistidos');

  // --- TESTE 8: COMPOSTO - BUSCA + LEMBRETE CONTEXTUALIZADO ---
  console.log('\n--- TESTE 8: Composto - Busca + Lembrete Contextualizado ---');
  const res8 = await orchestrator.processMessage(testUserId, 'Qual é meu carro e me lembra amanhã de olhar o seguro.');
  assert(res8.planStatus === 'completed', '8. Busca + lembrete executados');
  assert(res8.text.toLowerCase().includes('civic') && res8.text.toLowerCase().includes('lembrete'), '8.1 Resposta sintetiza a busca de Civic e o agendamento do lembrete');

  // --- TESTE 9: PANORAMA DA SEMANA (overview.get) ---
  console.log('\n--- TESTE 9: Panorama da Semana ---');
  const res9 = await orchestrator.processMessage(testUserId, 'Me diz o que preciso resolver essa semana.');
  assert(res9.planStatus === 'completed' && (res9.toolUsed === 'overview.get' || res9.text.toLowerCase().includes('lembrete') || res9.text.toLowerCase().includes('semana')), '9. Panorama da semana executado com sucesso');

  // --- TESTE 10: CONVERSA DIRETA (CHAT - ZERO FERRAMENTAS) ---
  console.log('\n--- TESTE 10: Conversa Direta (CHAT) ---');
  const res10 = await orchestrator.processMessage(testUserId, 'O que é inteligência artificial?');
  assert(res10.intent === 'CHAT' && res10.planSteps?.length === 0, '10. Pergunta aberta tratada como CHAT puro sem ferramentas');

  // --- TESTE 11: FALHA PROPOSITAL / ISOLAMENTO DE ERRO ---
  console.log('\n--- TESTE 11: Isolamento de Erro & Não Mentir ---');
  const fakePlan = {
    id: 'test_fail_plan',
    goal: 'Teste de erro',
    userId: testUserId,
    rawMessage: 'Teste de erro',
    status: 'planning',
    steps: [
      { id: 'step_1', tool: 'ferramenta_inexistente', arguments: {}, status: 'pending', description: 'Executando ferramenta que não existe...' }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const failReport = await executor.executePlan(fakePlan, repo, toolRegistry, ctx);
  assert(failReport.plan.status === 'failed', '11. Ferramenta com erro marca plano como failed');
  assert(failReport.failedSteps.length === 1, '11.1 Passo falho registrado honestamente');

  // --- TESTE 12: CONFIRMAÇÃO OBRIGATÓRIA ---
  console.log('\n--- TESTE 12: Confirmação Obrigatória em Ação Destrutiva ---');
  const res12 = await orchestrator.processMessage(testUserId, 'Deleta a memória do meu carro');
  assert(res12.planStatus === 'waiting_confirmation' && res12.requiresConfirmation === true, '12. Exclusão de memória pausa em waiting_confirmation');
  const res12Confirm = await orchestrator.processMessage(testUserId, 'Sim, pode apagar');
  assert(res12Confirm.planStatus === 'completed' && res12Confirm.intent === 'MEMORY_DELETE', '12.1 Confirmação subsequente conclui a exclusão');

  // --- TESTE CRÍTICO (FLUXO COMPLETO MULTIETAPA) ---
  console.log('\n======================================================');
  console.log('--- TESTE CRÍTICO: REUNIÃO + LEMBRETE + CONTATO FORNECEDOR ---');
  console.log('======================================================');
  await repo.clear(testUserId);
  ctx.clear(testUserId);

  const criticalMsg = 'Titi, amanhã eu tenho uma reunião com o João às 15h. Me lembra uma hora antes e guarda que o João é meu fornecedor.';
  const critPlan = planner.createPlan(testUserId, criticalMsg, await repo.list(testUserId));

  assert(critPlan.steps.length === 4, '13.1 Plano decomposto em exatamente 4 etapas');
  assert(critPlan.steps[0].tool === 'calendar.create', '13.2 Etapa 1 é calendar.create');
  assert(critPlan.steps[1].tool === 'reminder.create', '13.3 Etapa 2 é reminder.create (1 hora antes)');
  assert(critPlan.steps[2].tool === 'memory.search', '13.4 Etapa 3 é memory.search de João');
  assert(critPlan.steps[3].tool === 'memory.create' || critPlan.steps[3].tool === 'memory.update', '13.5 Etapa 4 é salvar João como fornecedor');

  const critResult = await orchestrator.processMessage(testUserId, criticalMsg);
  assert(critResult.planStatus === 'completed', '13.6 Todas as 4 etapas executadas com sucesso');

  const finalMemories = await repo.list(testUserId);
  const meetingMem = finalMemories.find(m => m.subject.toLowerCase().includes('joão') && (m.type === 'event' || m.category === 'agenda'));
  const reminderMem = finalMemories.find(m => m.type === 'reminder');
  const joaoMem = finalMemories.find(m => m.subject === 'João' && m.type === 'person');

  assert(!!meetingMem, '13.7 Reunião com João criada na agenda');
  assert(!!reminderMem, '13.8 Lembrete de 1 hora antes criado');
  assert(!!joaoMem && (joaoMem.content.includes('fornecedor') || joaoMem.attributes?.role === 'fornecedor'), '13.9 João salvo como fornecedor');
  assert(critResult.text.toLowerCase().includes('joão') && critResult.text.toLowerCase().includes('fornecedor'), '13.10 Resumo final sintetiza com precisão o que foi executado');

  console.log(`\n======================================================`);
  console.log(`BATERIA AGENT 2.0 FINALIZADA: ${passed} PASSARAM, ${failed} FALHARAM.`);
  console.log(`======================================================\n`);

  if (failed > 0) process.exit(1);
}

runAgent2Tests();
