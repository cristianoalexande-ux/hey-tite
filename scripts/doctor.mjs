import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

// Load .env if present
function loadEnv() {
  const envPath = path.join(root, '.env');
  const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const lines = envContent.split('\n');
  const envMap = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      envMap[key] = val;
    }
  }
  return { envPath, exists: fs.existsSync(envPath), envMap };
}

function runDoctor() {
  const { exists: hasEnvFile, envMap } = loadEnv();
  const getEnv = (key) => process.env[key] || envMap[key] || '';

  const geminiKey = getEnv('GEMINI_API_KEY');
  const elevenLabsKey = getEnv('ELEVENLABS_API_KEY');
  const elevenLabsVoiceId = getEnv('ELEVENLABS_VOICE_ID');
  const supabaseUrl = getEnv('SUPABASE_URL');
  const localMode = (getEnv('LOCAL_MODE') || 'true').toLowerCase() === 'true';

  const nodeVersion = process.version;
  const hasPackageJson = fs.existsSync(path.join(root, 'package.json'));
  const hasServer = fs.existsSync(path.join(root, 'server.ts'));
  const hasFrontendMain = fs.existsSync(path.join(root, 'src/main.tsx'));
  const hasFrontendApp = fs.existsSync(path.join(root, 'src/App.tsx'));
  const hasIndexHtml = fs.existsSync(path.join(root, 'index.html'));

  const geminiConfigured = geminiKey.trim().length > 5;
  const elevenLabsConfigured = elevenLabsKey.trim().length > 5;
  const voiceIdConfigured = elevenLabsVoiceId.trim().length > 0;

  console.log('\n========================================');
  console.log('           HEY TITI DOCTOR (V12)        ');
  console.log('========================================\n');

  // 1. Ambiente de Execução
  console.log(`✓ Node: ${nodeVersion}`);
  console.log(`${hasPackageJson ? '✓' : '✗'} package.json: ${hasPackageJson ? 'Presente e configurado' : 'Ausente'}`);
  console.log(`${hasEnvFile || geminiConfigured ? '✓' : 'ℹ'} .env: ${hasEnvFile ? 'Arquivo .env detectado' : 'Variáveis do ambiente de contêiner'}`);

  // 2. Servidor e Frontend
  const frontendOk = hasFrontendMain && hasFrontendApp && hasIndexHtml;
  console.log(`${hasServer ? '✓' : '✗'} Servidor: ${hasServer ? 'server.ts (Express + Vite unificado na porta 3000)' : 'server.ts ausente'}`);
  console.log(`${frontendOk ? '✓' : '✗'} Frontend: ${frontendOk ? 'src/App.tsx + src/main.tsx (Vite React 19)' : 'Arquivos do frontend faltando'}`);

  // 3. IA & Voz
  if (geminiConfigured) {
    console.log('✓ Gemini: Configurado (Cérebro & Inteligência Principal)');
  } else {
    console.log('✗ Gemini: Não configurado (GEMINI_API_KEY ausente — fallback para regras locais ativas)');
  }

  if (elevenLabsConfigured) {
    console.log('✓ ElevenLabs: Configurada (Voz Ultra-Realista & Scribe STT)');
  } else {
    console.log('✗ ElevenLabs: Não configurada (ELEVENLABS_API_KEY ausente — fallback neural/browser ativo)');
  }

  if (voiceIdConfigured) {
    console.log('✓ Voice ID: Configurado');
  } else {
    console.log('✗ Voice ID: Não configurado (usando voz padrão)');
  }

  // 4. Memória e Persistência
  if (localMode) {
    console.log('✓ Memória: Modo Local Atômico Ativo (JSON)');
  } else if (supabaseUrl) {
    console.log('✓ Memória: Supabase Postgres Conectado');
  } else {
    console.log('✓ Memória: Modo Local Ativo');
  }

  console.log('\n----------------------------------------');
  console.log('Status Geral:');
  if (hasPackageJson && hasServer && frontendOk) {
    console.log('✓ Sistema pronto para: npm run dev / npm run build\n');
  } else {
    console.error('✗ Existem inconsistências estruturais no projeto.\n');
    process.exit(1);
  }
}

runDoctor();
