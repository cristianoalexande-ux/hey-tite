import assert from 'node:assert';
import { AgentOrchestrator } from '../services/api/src/core/agentOrchestrator.js';
import { LocalMemoryRepository } from '../services/api/src/core/repository.js';
import { ContextEngine } from '../services/api/src/core/contextEngine.js';
import { ToolRegistry } from '../services/api/src/core/toolRegistry.js';
import { PersonalityEngine } from '../services/api/src/core/personalityEngine.js';

console.log('=== TESTE DO AGENT ORCHESTRATOR (HEY TITI) ===\n');

async function runTests() {
  const repo = new LocalMemoryRepository();
  const contextEngine = new ContextEngine();
  const toolRegistry = new ToolRegistry();
  const personalityEngine = new PersonalityEngine();

  // Mock AI Provider offline for fast & deterministic testing
  const mockAiProvider = {
    isAvailable: () => true,
    generateNaturalResponse: async (msg) => `Resposta conversacional sobre: ${msg}`,
    transcribeAudio: async () => 'transcrição',
    speakText: async () => null,
    analyzePhoto: async () => 'foto analisada'
  };

  const orchestrator = new AgentOrchestrator(
    repo,
    contextEngine,
    toolRegistry,
    mockAiProvider,
    personalityEngine
  );

  const userId = 'test-user-agent-' + Date.now();

  // ----------------------------------------------------
  // Teste 1: "Que horas são?" -> time.get
  // ----------------------------------------------------
  console.log('[1/8] Testando "Que horas são?"...');
  const t1 = await orchestrator.processMessage({
    userId,
    message: 'Que horas são?'
  });
  console.log('  -> Intent:', t1.intent, '| Tool:', t1.toolUsed, '| Texto:', t1.text);
  assert.strictEqual(t1.intent, 'TIME', 'Deveria classificar como TIME');
  assert.strictEqual(t1.toolUsed, 'time.get', 'Deveria executar time.get');
  assert.ok(t1.toolResult?.ok, 'ToolResult deve ser ok: true');
  assert.ok(t1.text.toLowerCase().includes('são') || t1.text.toLowerCase().includes('horário'), 'Resposta deve conter horário');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 2: "Quanto é 20 + 25?" -> calculator.calc -> 45
  // ----------------------------------------------------
  console.log('[2/8] Testando "Quanto é 20 + 25?"...');
  const t2 = await orchestrator.processMessage({
    userId,
    message: 'Quanto é 20 + 25?'
  });
  console.log('  -> Intent:', t2.intent, '| Tool:', t2.toolUsed, '| Resultado:', t2.toolResult?.data?.result, '| Texto:', t2.text);
  assert.strictEqual(t2.intent, 'CALCULATOR', 'Deveria classificar como CALCULATOR');
  assert.strictEqual(t2.toolUsed, 'calculator.calc', 'Deveria executar calculator.calc');
  assert.strictEqual(t2.toolResult?.data?.result, 45, '20 + 25 deve ser 45');
  assert.ok(t2.text.includes('45'), 'Texto deve conter 45');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 3: "Meu carro é um Civic." -> memory.create
  // ----------------------------------------------------
  console.log('[3/8] Testando "Meu carro é um Civic."...');
  const t3 = await orchestrator.processMessage({
    userId,
    message: 'Meu carro é um Civic.'
  });
  console.log('  -> Intent:', t3.intent, '| Tool:', t3.toolUsed, '| Texto:', t3.text);
  assert.ok(t3.intent === 'MEMORY_CREATE' || t3.intent === 'MEMORY_UPDATE', 'Deveria classificar como MEMORY_CREATE');
  assert.ok(t3.toolUsed === 'memory.create' || t3.toolUsed === 'memory.update', 'Deveria usar tool de memória');
  assert.ok(t3.memoryUpdated, 'memoryUpdated deve ser true');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 4: "Qual é meu carro?" -> memory.search
  // ----------------------------------------------------
  console.log('[4/8] Testando "Qual é meu carro?"...');
  const t4 = await orchestrator.processMessage({
    userId,
    message: 'Qual é meu carro?'
  });
  console.log('  -> Intent:', t4.intent, '| Tool:', t4.toolUsed, '| Texto:', t4.text);
  assert.strictEqual(t4.intent, 'MEMORY_SEARCH', 'Deveria classificar como MEMORY_SEARCH');
  assert.strictEqual(t4.toolUsed, 'memory.search', 'Deveria executar memory.search');
  assert.ok(t4.text.toLowerCase().includes('civic'), 'Resposta deve conter Civic');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 5: "Agora meu carro é um Corolla." -> memory.update
  // ----------------------------------------------------
  console.log('[5/8] Testando "Agora meu carro é um Corolla."...');
  const t5 = await orchestrator.processMessage({
    userId,
    message: 'Agora meu carro é um Corolla.'
  });
  console.log('  -> Intent:', t5.intent, '| Tool:', t5.toolUsed, '| Texto:', t5.text);
  assert.strictEqual(t5.intent, 'MEMORY_UPDATE', 'Deveria classificar como MEMORY_UPDATE');
  assert.strictEqual(t5.toolUsed, 'memory.update', 'Deveria executar memory.update');
  assert.ok(t5.memoryUpdated, 'memoryUpdated deve ser true');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 6: "Me lembra amanhã às 10 de ligar para João." -> reminder.create
  // ----------------------------------------------------
  console.log('[6/8] Testando "Me lembra amanhã às 10 de ligar para João."...');
  const t6 = await orchestrator.processMessage({
    userId,
    message: 'Me lembra amanhã às 10 de ligar para João.'
  });
  console.log('  -> Intent:', t6.intent, '| Tool:', t6.toolUsed, '| Texto:', t6.text);
  assert.strictEqual(t6.intent, 'REMINDER_CREATE', 'Deveria classificar como REMINDER_CREATE');
  assert.strictEqual(t6.toolUsed, 'reminder.create', 'Deveria executar reminder.create');
  assert.ok(t6.text.toLowerCase().includes('joão') || t6.text.toLowerCase().includes('joao'), 'Resposta deve mencionar João');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 7: "Onde estava minha chave antes?" -> history query
  // ----------------------------------------------------
  console.log('[7/8] Testando "Onde estava minha chave antes?"...');
  // Primeiro criamos e movemos a chave
  await orchestrator.processMessage({ userId, message: 'Guardei minha chave na gaveta.' });
  await orchestrator.processMessage({ userId, message: 'Agora mudei minha chave para a mesa.' });

  const t7 = await orchestrator.processMessage({
    userId,
    message: 'Onde estava minha chave antes?'
  });
  console.log('  -> Intent:', t7.intent, '| Tool:', t7.toolUsed, '| Texto:', t7.text);
  assert.strictEqual(t7.intent, 'HISTORY', 'Deveria classificar como HISTORY');
  assert.strictEqual(t7.toolUsed, 'memory.search', 'Deveria buscar histórico');
  assert.ok(t7.text.toLowerCase().includes('gaveta') || t7.text.toLowerCase().includes('antes'), 'Deve citar o local anterior');
  console.log('  ✓ Passou!\n');

  // ----------------------------------------------------
  // Teste 8: Pergunta genérica -> CHAT (sem ferramentas indevidas)
  // ----------------------------------------------------
  console.log('[8/8] Testando "O que é inteligência artificial?" (CHAT)...');
  const t8 = await orchestrator.processMessage({
    userId,
    message: 'O que é inteligência artificial?'
  });
  console.log('  -> Intent:', t8.intent, '| Tool:', t8.toolUsed || 'nenhuma', '| Texto:', t8.text);
  assert.strictEqual(t8.intent, 'CHAT', 'Deveria classificar como CHAT');
  assert.strictEqual(t8.toolUsed, undefined, 'Não deve chamar tool indevida para chat genérico');
  assert.ok(t8.text.length > 0, 'Deve ter resposta textual');
  console.log('  ✓ Passou!\n');

  console.log('====================================================');
  console.log('🎉 TODOS OS 8 TESTES DO AGENT ORCHESTRATOR PASSARAM!');
  console.log('====================================================');
}

runTests().catch(err => {
  console.error('\n❌ Falha nos testes do Agent Orchestrator:', err);
  process.exit(1);
});
