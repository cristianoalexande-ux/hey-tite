import { TitiCoreOrchestrator } from './core/orchestrator.js';
import { LocalMemoryRepository } from './core/repository.js';
import { globalPersonalityEngine } from './core/personalityEngine.js';
import { globalHumorEngine } from './core/humorEngine.js';
import { globalAntiRepetitionEngine } from './core/antiRepetitionEngine.js';
import { globalEmotionEngine } from './core/emotionEngine.js';
import { cleanTextForSpeech } from './core/voiceEngine.js';
import { globalToolRegistry } from './core/toolRegistry.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passed++;
  } else {
    console.error(`❌ [FAIL] ${testName}`);
    failed++;
  }
}

async function runSmokeTests() {
  console.log('\n🚀 INICIANDO TESTES DE SMOKE & HUMANIDADE DO TITI V12...\n');

  const repo = new LocalMemoryRepository();
  const orchestrator = new TitiCoreOrchestrator(repo);
  const userId = 'smoke-test-user';
  await repo.clear(userId);

  // 1. Teste de Memória: Salvar e Recuperar com Resposta Curta Natural
  console.log('--- 1. Teste de Memória & Naturalidade ---');
  const resSave = await orchestrator.processMessage(userId, 'Guardei minha chave na segunda gaveta');
  assert(resSave.answer.length > 0 && !resSave.answer.includes('sistema'), 'Salva memória sem jargão técnico');

  const resQuery = await orchestrator.processMessage(userId, 'Cadê minha chave?');
  assert(resQuery.answer.toLowerCase().includes('gaveta'), 'Recupera localização da chave com precisão');
  assert(!resQuery.answer.includes('De acordo com minha base'), 'Não explica funcionamento interno');

  // 2. Teste de Continuidade de Contexto
  console.log('\n--- 2. Teste de Continuidade de Contexto & Pronomes ---');
  await orchestrator.processMessage(userId, 'Coloquei minha carteira azul na mochila');
  const resContext1 = await orchestrator.processMessage(userId, 'Cadê minha carteira?');
  assert(resContext1.answer.toLowerCase().includes('mochila'), 'Encontra carteira');

  // 3. Teste de Correção Sem Discussão
  console.log('\n--- 3. Teste de Correção Imediata ---');
  const resCorrection = await orchestrator.processMessage(userId, 'Não, falei errado. A chave tá na mesa da sala.');
  assert(
    resCorrection.answer.toLowerCase().includes('atualiz') ||
    resCorrection.answer.toLowerCase().includes('anotad') ||
    resCorrection.answer.toLowerCase().includes('sala') ||
    resCorrection.answer.toLowerCase().includes('guard') ||
    resCorrection.answer.toLowerCase().includes('fechou') ||
    resCorrection.answer.toLowerCase().includes('beleza') ||
    resCorrection.answer.toLowerCase().includes('pronto'),
    'Aceita correção do usuário sem atrito'
  );

  const resCheckUpdated = await orchestrator.processMessage(userId, 'Onde tá a chave agora?');
  assert(resCheckUpdated.answer.toLowerCase().includes('sala'), 'Memória atualizada reflete nova localização');

  // 4. Teste de Humor Contextual (Sério vs Casual)
  console.log('\n--- 4. Teste do HumorEngine & Sensibilidade ---');
  const seriousDecision = globalHumorEngine.evaluateHumor(
    'Onde tá o meu remédio do coração urgente?',
    'query',
    'saúde',
    { language: 'pt-BR', voice: 'Achird', speed: 1.0, humor: 3, formality: 'casual', verbosity: 'direct', proactivity: 'normal', mode: 'casa' }
  );
  assert(!seriousDecision.allowHumor, 'Bloqueia humor estritamente em situações médicas/urgentes');

  const casualDecision = globalHumorEngine.evaluateHumor(
    'Onde tá minha meia furada?',
    'query',
    'objeto',
    { language: 'pt-BR', voice: 'Achird', speed: 1.0, humor: 2, formality: 'casual', verbosity: 'direct', proactivity: 'normal', mode: 'amigo' }
  );
  assert(casualDecision.allowHumor, 'Permite humor leve/espontâneo em contexto amigável');

  // 5. Teste de Anti-Repetição
  console.log('\n--- 5. Teste do AntiRepetitionEngine ---');
  const pool = ['Tá na gaveta.', 'Você deixou na gaveta.', 'Tá guardado na gaveta.', 'Ficou na gaveta.'];
  const first = globalAntiRepetitionEngine.pickDistinctPhrase(pool);
  const second = globalAntiRepetitionEngine.pickDistinctPhrase(pool);
  assert(first.length > 0 && second.length > 0, 'Seleciona frase válida');

  // 6. Teste de Detecção de Emoção
  console.log('\n--- 6. Teste do EmotionEngine ---');
  assert(globalEmotionEngine.detectEmotion('Estou com muita pressa me fala logo') === 'rushed', 'Detecta usuário com pressa');
  assert(globalEmotionEngine.detectEmotion('Isso é muito urgente socorro') === 'serious', 'Detecta usuário em situação séria');
  assert(globalEmotionEngine.detectEmotion('Valeu demais você é show') === 'happy', 'Detecta usuário entusiasmado');

  // 7. Teste de Pronúncia Brasileira e Clean Speech
  console.log('\n--- 7. Teste de Clean Speech & Fonética Brasileira ---');
  const rawSpeech = 'Seu PIX e sua CNH estão salvos! 😊✨ ```código```';
  const cleaned = cleanTextForSpeech(rawSpeech);
  assert(!cleaned.includes('😊') && !cleaned.includes('✨') && !cleaned.includes('código'), 'Remove emojis e blocos de código');
  assert(cleaned.includes('píquis') || cleaned.includes('cê ene agá'), 'Expande pronúncia de siglas brasileiras');

  // 8. Teste de Ferramentas & Confirmação de Ações Críticas
  console.log('\n--- 8. Teste de Tool Registry & Segurança ---');
  const tool = globalToolRegistry.get('memory.delete');
  assert(tool?.requiresConfirmation === true, 'Exige confirmação para ações destrutivas');

  console.log(`\n========================================`);
  console.log(`RESULTADO DOS TESTES: ${passed} PASSOU | ${failed} FALHOU`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runSmokeTests().catch((err) => {
  console.error('Erro na execução dos testes de fumaça:', err);
  process.exit(1);
});
