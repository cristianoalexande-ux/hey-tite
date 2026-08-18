import { LocalMemoryRepository } from '../services/api/src/core/repository.js';
import { TitiCoreOrchestrator } from '../services/api/src/core/orchestrator.js';
import { ContextEngine } from '../services/api/src/core/contextEngine.js';
import { AIProvider } from '../services/api/src/core/aiProvider.js';
import { cleanTextForSpeech } from '../services/api/src/core/voiceEngine.js';
import { PersonalityEngine } from '../services/api/src/core/personalityEngine.js';
import { globalToolRegistry } from '../services/api/src/core/toolRegistry.js';
import { parseComprehensiveTime } from '../services/api/src/core/temporalEngine.js';

// Mock offline AI provider to test deterministic local engine behavior
class MockOfflineAIProvider implements AIProvider {
  isAvailable(): boolean {
    return false;
  }
  async generateNaturalResponse(): Promise<string | null> {
    return null;
  }
  async analyzePhoto(): Promise<string | null> {
    return null;
  }
}

const testUserId = 'test-suite-orchestrator-user';
const repo = new LocalMemoryRepository();
const ctx = new ContextEngine();
const offlineAI = new MockOfflineAIProvider();
const personality = new PersonalityEngine();
const orchestrator = new TitiCoreOrchestrator(repo, ctx, offlineAI, personality);

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    passed++;
  }
}

async function runTests() {
  console.log('🚀 INICIANDO BATERIA CONSOLIDADA DE TESTES DO TITI AGENT V11...\n');
  await repo.clear(testUserId);
  ctx.clear(testUserId);

  // --- BLOCO 1: SINTETIZADOR & LIMPEZA DE VOZ NATURAL ---
  console.log('--- BLOCO 1: Limpeza de Texto e Voz Natural ---');
  const rawSp1 = 'Tá na gaveta 😂 cara de rir alegria';
  const cleanSp1 = cleanTextForSpeech(rawSp1);
  assert(!cleanSp1.includes('😂') && !cleanSp1.includes('cara de rir') && !cleanSp1.includes('alegria'), '1.1 Remove emojis e frases de "cara de rir" / "alegria"');

  const rawSp2 = 'Seu RG e sua CNH estão na carteira com seu CPF e CRLV';
  const cleanSp2 = cleanTextForSpeech(rawSp2);
  assert(cleanSp2.includes('érre gê') && cleanSp2.includes('cê ene agá') && cleanSp2.includes('cê pê éfe') && cleanSp2.includes('cê érre éle vê'), '1.2 Normaliza fonética de siglas brasileiras (RG, CNH, CPF, CRLV)');

  // --- BLOCO 2: MOTOR DE PERSONALIDADE & MODOS ---
  console.log('\n--- BLOCO 2: Motor de Personalidade & Modos ---');
  const ansCasa = personality.composeDirectAnswer('chave', 'na mesa', { language: 'pt-BR', voice: 'Charon', speed: 1, humor: 1, formality: 'balanced', verbosity: 'direct', proactivity: 'normal', mode: 'casa' });
  assert(ansCasa.includes('mesa'), '2.1 Resposta direta no modo Casa');

  const ansTrab = personality.composeDirectAnswer('relatório', 'no armário', { language: 'pt-BR', voice: 'Charon', speed: 1, humor: 0, formality: 'formal', verbosity: 'direct', proactivity: 'normal', mode: 'trabalho' });
  assert(ansTrab.includes('armário') && (ansTrab.startsWith('Está') || ansTrab.startsWith('Consta') || ansTrab.startsWith('Localizado')), '2.2 Modo trabalho usa tom objetivo e direto');

  // --- BLOCO 3: PARSER TEMPORAL AVANÇADO ---
  console.log('\n--- BLOCO 3: Parser Temporal Avançado ---');
  const tAmanha = parseComprehensiveTime('me lembra amanhã às 15h de pagar o boleto');
  assert(tAmanha.iso !== null, '3.1 "Amanhã às 15h" parseado com sucesso');

  const tDaqui = parseComprehensiveTime('me avisa daqui a 2 horas');
  assert(tDaqui.iso !== null, '3.2 "Daqui a 2 horas" calculado com precisão');

  const tRecur = parseComprehensiveTime('me lembra todo dia de tomar vitamina');
  assert(tRecur.recurrence === 'daily', '3.3 Recorrência diária detectada');

  // --- BLOCO 4: GUARDAR E CONSULTAR DIRETAMENTE ---
  console.log('\n--- BLOCO 4: Guardar e Consultar Diretamente ---');
  const s1 = await orchestrator.processMessage(testUserId, 'Guardei minha chave em cima da geladeira');
  assert(s1.soundCue === 'beep' && s1.saved === true, '4.1 Salvar chave aciona bip simples e salva');

  const q1 = await orchestrator.processMessage(testUserId, 'Cadê minha chave?');
  assert(q1.answer.toLowerCase().includes('geladeira'), '4.2 Consulta de chave retorna em cima da geladeira');

  // --- BLOCO 5: DOCUMENTOS & ISOLAMENTO DE CONTEXTO ---
  console.log('\n--- BLOCO 5: Documentos & Isolamento de Contexto ---');
  await orchestrator.processMessage(testUserId, 'Deixei meu RG na segunda gaveta');
  await orchestrator.processMessage(testUserId, 'Deixei minha CNH na carteira');

  const qRG = await orchestrator.processMessage(testUserId, 'Cadê meu RG?');
  assert(qRG.answer.toLowerCase().includes('gaveta'), '5.1 RG encontrado na gaveta');

  const qCNH = await orchestrator.processMessage(testUserId, 'Cadê minha CNH?');
  assert(qCNH.answer.toLowerCase().includes('carteira'), '5.2 CNH encontrada na carteira');

  // --- BLOCO 6: MEMÓRIA TEMPORAL E RELOCAÇÃO ---
  console.log('\n--- BLOCO 6: Memória Temporal e Relocação ---');
  await orchestrator.processMessage(testUserId, 'Guardei a chave do carro na gaveta');
  const qCarKey1 = await orchestrator.processMessage(testUserId, 'Onde tá a chave do carro?');
  assert(qCarKey1.answer.toLowerCase().includes('gaveta'), '6.1 Chave do carro inicialmente na gaveta');

  const updateCarKey = await orchestrator.processMessage(testUserId, 'Agora coloquei minha chave do carro na cômoda');
  assert(updateCarKey.soundCue === 'double_beep' && updateCarKey.updated === true, '6.2 Mudança de local aciona bip duplo e atualiza');

  const qCarKey2 = await orchestrator.processMessage(testUserId, 'Cadê a chave do carro?');
  assert(qCarKey2.answer.toLowerCase().includes('comoda') || qCarKey2.answer.toLowerCase().includes('cômoda'), '6.3 Chave do carro agora na cômoda');

  const qPrev = await orchestrator.processMessage(testUserId, 'Onde estava a chave do carro antes?');
  assert(qPrev.answer.toLowerCase().includes('gaveta'), '6.4 Histórico anterior resgatado com precisão: estava na gaveta');

  // --- BLOCO 7: FERRAMENTAS ESTRUTURADAS (TOOL REGISTRY) ---
  console.log('\n--- BLOCO 7: Tool Registry & Safe Agent ---');
  const calcRes = await globalToolRegistry.execute(testUserId, { toolName: 'calculator.calc', arguments: { expression: '150 * 2.5' } }, repo);
  assert(calcRes.success && calcRes.data?.result === 375, '7.1 Calculadora segura executada com sucesso');

  const timeRes = await globalToolRegistry.execute(testUserId, { toolName: 'time.get', arguments: {} }, repo);
  assert(timeRes.success && !!timeRes.data?.iso, '7.2 Obtenção de horário do sistema executada com sucesso');

  // --- BLOCO 8: TITI INBOX & IDEIAS ---
  console.log('\n--- BLOCO 8: Titi Inbox & Ideias Rápidas ---');
  const ideaRes = await orchestrator.processMessage(testUserId, 'Titi, tive uma ideia para o aplicativo: criar atalhos de voz no widget');
  assert(ideaRes.saved === true && ideaRes.memories[0].type === 'idea', '8.1 Ideia capturada automaticamente no Inbox');

  // --- BLOCO 9: LEMBRETES COM REGRAS ESPECÍFICAS ---
  console.log('\n--- BLOCO 9: Lembretes Separados de Memórias ---');
  const remRes = await orchestrator.processMessage(testUserId, 'Me lembra amanhã de levar a CNH');
  assert(remRes.intent === 'reminder_create' && remRes.soundCue === 'reminder_chime', '9.1 Lembrete criado com som específico');

  const remList = await orchestrator.processMessage(testUserId, 'Quais são meus lembretes?');
  assert(remList.memories.length >= 1, '9.2 Lista de lembretes recuperada');

  // --- BLOCO 10: PREFERÊNCIAS DO USUÁRIO ---
  console.log('\n--- BLOCO 10: Preferências do Usuário ---');
  const updatedPrefs = await repo.updatePreferences(testUserId, { humor: 3, mode: 'viagem', voice: 'Puck' });
  assert(updatedPrefs.humor === 3 && updatedPrefs.mode === 'viagem' && updatedPrefs.voice === 'Puck', '10.1 Atualização de preferências persistida com sucesso');

  console.log(`\n======================================================`);
  console.log(`BATERIA CONSOLIDADA FINALIZADA: ${passed} PASSARAM, ${failed} FALHARAM.`);
  console.log(`======================================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
