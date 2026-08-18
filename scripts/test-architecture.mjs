import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    failed++;
  }
}

console.log('\n🏛️  EXECUTANDO TESTE DE ARQUITETURA CONSOLIDADA DO HEY TITI...\n');

// 1. Existe um frontend principal
const frontendExists =
  fs.existsSync(path.join(root, 'src/App.tsx')) &&
  fs.existsSync(path.join(root, 'src/main.tsx')) &&
  fs.existsSync(path.join(root, 'index.html'));
assert(frontendExists, '1. Frontend principal único e ativo em /src/ (App.tsx + main.tsx + index.html)');

// 2. Existe um servidor principal
const serverExists = fs.existsSync(path.join(root, 'server.ts'));
assert(serverExists, '2. Servidor principal único em /server.ts');

// 3. package.json aponta para os arquivos corretos
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
assert(
  pkg.scripts.dev && pkg.scripts.dev.includes('server.ts') &&
  pkg.scripts.build && pkg.scripts.build.includes('server.ts'),
  '3. package.json scripts apontam para server.ts'
);

// 4. npm run dev está coerente
assert(
  pkg.scripts.dev === 'tsx server.ts',
  '4. Script "dev" inicia diretamente o servidor oficial unificado'
);

// 5. npm run build está coerente
assert(
  pkg.scripts.build && pkg.scripts.build.includes('vite build') && pkg.scripts.build.includes('esbuild'),
  '5. Script "build" compila frontend (Vite) e backend (esbuild CJS)'
);

// 6. Doctor verifica Gemini
const doctorContent = fs.readFileSync(path.join(root, 'scripts/doctor.mjs'), 'utf8');
assert(
  doctorContent.includes('GEMINI_API_KEY') && doctorContent.includes('Gemini'),
  '6. Doctor verifica variáveis e estado do Gemini'
);

// 7. Doctor verifica ElevenLabs
assert(
  doctorContent.includes('ELEVENLABS_API_KEY') && doctorContent.includes('ElevenLabs'),
  '7. Doctor verifica variáveis e estado da ElevenLabs'
);

// 8. Não existe OPENAI_API_KEY obrigatório sem uso real
assert(
  !doctorContent.includes('OPENAI_API_KEY'),
  '8. Doctor e fluxo principal não exigem OPENAI_API_KEY'
);

// 9. Não existem scripts apontando para arquivos inexistentes
let missingScriptTarget = false;
for (const [name, command] of Object.entries(pkg.scripts || {})) {
  // Check if command references specific script files
  const matches = command.match(/(?:node|tsx)\s+([a-zA-Z0-9_\-\.\/]+\.(?:ts|js|mjs))/g);
  if (matches) {
    for (const match of matches) {
      const fileTarget = match.replace(/^(?:node|tsx)\s+/, '').trim();
      if (!fs.existsSync(path.join(root, fileTarget))) {
        console.error(`Script "${name}" referencia arquivo inexistente: ${fileTarget}`);
        missingScriptTarget = true;
      }
    }
  }
}
assert(!missingScriptTarget, '9. Todos os scripts no package.json apontam para arquivos reais existentes');

// 10. Não existem endpoints principais duplicados
const serverContent = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
const routeRegex = /app\.(get|post|put|delete|patch)\(\s*['"](\/api\/[^'"]+)['"]/g;
const uniqueEndpoints = new Set();
let hasDuplicate = false;
let match;
while ((match = routeRegex.exec(serverContent)) !== null) {
  const method = match[1].toUpperCase();
  const endpoint = match[2];
  const key = `${method} ${endpoint}`;
  if (uniqueEndpoints.has(key)) {
    console.warn(`Aviso de endpoint duplicado encontrado: ${key}`);
    hasDuplicate = true;
  }
  uniqueEndpoints.add(key);
}
assert(!hasDuplicate, '10. Não existem endpoints de API conflitantes ou duplicados no servidor oficial');

console.log(`\n======================================================`);
console.log(`TESTES DE ESTRUTURA: ${passed} PASSARAM, ${failed} FALHARAM`);
console.log(`======================================================\n`);

if (failed > 0) {
  process.exit(1);
}
