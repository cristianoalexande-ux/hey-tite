export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const STOPWORDS = new Set(
  `
eu meu minha meus minhas o a os as um uma uns umas de do da dos das e em no na nos nas nós com sem que como onde qual quais cadê cade me te se isso essa esse aquilo aquela aquele esta está estão foi era estava estavam voce você quero queria preciso saber fala diga então entao tipo sobre mais menos coisa coisas aqui ali lá la agora hoje ontem amanhã amanha depois muito seu sua seus suas tem tenho tinha tá ta ai aí né ne
`
    .split(/\s+/)
    .map(s => normalize(s))
    .filter(Boolean)
);

// Dicionário semântico e sinônimos brasileiros para Segundo Cérebro
export const SYNONYM_MAP: Record<string, string[]> = {
  cnh: ['carteira de motorista', 'carteira de habilitacao', 'habilitacao', 'carta de motorista', 'documento de dirigir', 'cnh'],
  'carteira de motorista': ['cnh', 'habilitacao', 'carteira de habilitacao', 'carta de motorista'],
  'carteira de habilitacao': ['cnh', 'carteira de motorista', 'habilitacao'],
  habilitacao: ['cnh', 'carteira de motorista', 'carteira de habilitacao'],
  rg: ['identidade', 'carteira de identidade', 'registro geral', 'documento de identidade', 'rg'],
  identidade: ['rg', 'carteira de identidade', 'registro geral', 'documento de identidade'],
  'documento de identidade': ['rg', 'identidade', 'carteira de identidade', 'registro geral'],
  'registro geral': ['rg', 'identidade', 'documento de identidade'],
  cpf: ['cadastro de pessoa fisica', 'cpf', 'documento do cpf'],
  passaporte: ['documento de viagem', 'passaporte brasileiro', 'passaporte'],
  'chave do carro': ['chave do veiculo', 'chave reserva do carro', 'chave do automovel', 'chave do carro', 'chave'],
  'chave reserva': ['chave reserva do carro', 'chave reserva de casa', 'chave suplente'],
  'chave de casa': ['chave da casa', 'chave do portao', 'chave da porta', 'chave de casa', 'chave'],
  'documento do carro': ['crlv', 'documentos do carro', 'documento do veiculo', 'ipva', 'seguro do carro'],
  'documentos do carro': ['crlv', 'documento do carro', 'documento do veiculo', 'ipva'],
  coleira: ['coleira do cachorro', 'coleira do rex', 'coleira do cao', 'guia do cachorro', 'coleira'],
  'coleira do cachorro': ['coleira', 'coleira do rex', 'guia do cachorro'],
  'cartao de credito': ['cartao', 'cartao do banco', 'cartao de debito', 'cartao de credito'],
  cartao: ['cartao de credito', 'cartao de debito', 'cartao do banco', 'cartao'],
  notebook: ['computador', 'laptop', 'macbook', 'pc', 'notebook'],
  computador: ['notebook', 'laptop', 'pc', 'computador'],
  oculos: ['oculos de grau', 'oculos de sol', 'oculos'],
  carteira: ['carteira de bolso', 'carteira de dinheiro', 'porta cartoes', 'carteira'],
  moto: ['motocicleta', 'scooter', 'moto'],
  motocicleta: ['moto', 'scooter'],
  carro: ['automovel', 'veiculo', 'carro'],
  gato: ['gatinho', 'felino', 'gata', 'gato'],
  cachorro: ['cao', 'cão', 'cadela', 'cachorrinha', 'cachorrinho', 'dog', 'pet', 'cachorro'],
  pet: ['cachorro', 'gato', 'bicho de estimacao', 'pet'],
  remedio: ['medicamento', 'remedios', 'medicamentos', 'comprimido', 'pilula', 'remedio']
};

export const CATEGORY_SYNONYMS: Record<string, string[]> = {
  documento: ['documento', 'documentos', 'cnh', 'rg', 'cpf', 'passaporte', 'contrato', 'papel', 'certidao', 'comprovante', 'crlv'],
  chave: ['chave', 'chaves', 'chaveiro', 'chave do carro', 'chave de casa', 'chave reserva', 'chave do portao'],
  objeto: ['objeto', 'objetos', 'coisa', 'coisas', 'item', 'itens', 'carteira', 'mochila', 'bolsa', 'oculos', 'relogio', 'ferramenta', 'caixa', 'mala'],
  veiculo: ['carro', 'moto', 'veiculo', 'automovel', 'bicicleta', 'bike', 'capacete', 'motocicleta'],
  pet: ['cachorro', 'gato', 'pet', 'coleira', 'racao', 'rex', 'cao', 'cão', 'felino'],
  financeiro: ['cartao', 'dinheiro', 'conta', 'boleto', 'ipva', 'banco', 'pix', 'nota'],
  eletronico: ['celular', 'telefone', 'computador', 'notebook', 'carregador', 'fone', 'tablet', 'macbook'],
  remedio: ['remedio', 'medicamento', 'comprimido', 'vitamina', 'receita']
};

export const LOCATION_PREPOSITIONS = [
  'em cima da', 'em cima do', 'em cima de',
  'embaixo da', 'embaixo do', 'embaixo de',
  'debaixo da', 'debaixo do', 'debaixo de',
  'dentro da', 'dentro do', 'dentro de',
  'ao lado da', 'ao lado do', 'ao lado de',
  'perto da', 'perto do', 'perto de',
  'atras da', 'atras do', 'atras de',
  'frente da', 'frente do', 'frente de',
  'sobre a', 'sobre o', 'sobre',
  'para a', 'para o', 'para', 'pro', 'pra',
  'na', 'no', 'em'
];

export function extractLocation(input: string): string | null {
  const norm = normalize(input);

  // Check relocation pattern: "mudei / passei / troquei X para/pra/pro Y"
  const relockMatch = norm.match(/\b(?:mudei|passei|troquei|coloquei|guardei|botei|pus)\s+.+?\s+(?:para a|para o|pra|pro|para|na|no|em|em cima da|em cima do|dentro da|dentro do|embaixo da|embaixo do)\s+([a-z0-9\s]+?)(?:$|[.,;!?]|\s+(?:ontem|hoje|porque))/i);
  if (relockMatch && relockMatch[1]) {
    const loc = relockMatch[1].trim();
    if (loc && !STOPWORDS.has(loc)) {
      // Find which preposition was used
      for (const prep of LOCATION_PREPOSITIONS) {
        if (norm.includes(` ${prep} ${loc}`)) {
          return `${prep} ${loc}`.replace(/\s+/g, ' ').trim();
        }
      }
      return loc;
    }
  }

  for (const prep of LOCATION_PREPOSITIONS) {
    const regex = new RegExp(`\\b${prep}\\s+([a-z0-9\\s]+?)(?:\\s+(?:ontem|hoje|porque|pois|e\\s+guardei|e\\s+deixei|$|[.,;!?]))`, 'i');
    const m = norm.match(regex);
    if (m?.[1]) {
      const loc = m[1].trim();
      if (loc && !STOPWORDS.has(loc) && loc.length >= 2) {
        return `${prep} ${loc}`.replace(/\s+/g, ' ').trim();
      }
    }
  }

  // Fallback direct match at end of string
  for (const prep of LOCATION_PREPOSITIONS) {
    const regex = new RegExp(`\\b${prep}\\s+([a-z0-9\\s]{2,40})$`, 'i');
    const m = norm.match(regex);
    if (m?.[1]) {
      const loc = m[1].trim();
      if (loc && !STOPWORDS.has(loc)) {
        return `${prep} ${loc}`.replace(/\s+/g, ' ').trim();
      }
    }
  }
  return null;
}

export function extractSubject(input: string): string {
  let text = input.trim();
  text = text.replace(/^["“”']+|["“”']+$/g, '');
  text = text.replace(/^\s*(?:hey\s+titi|titi)\b[,!:\s]*/i, '');

  // Remove question starters
  text = text
    .replace(/^(?:onde\s+(?:está|esta|ficou|fica|tá|ta|deixei|guardei)|cad[eê]\s+(?:o|a|os|as|meu|minha|meus|minhas)?|qual\s+(?:é\s+o|e\s+o|é\s+a|e\s+a|é|e)|qual\s+|quais\s+são\s+|quais\s+|me\s+diz\s+(?:onde\s+está|onde\s+esta|cad[eê])|você\s+lembra\s+onde\s+(?:está|esta)|voce\s+lembra\s+onde\s+(?:está|esta)|e\s+(?:o|a|meu|minha|meus|minhas|aquele|aquela)\s+)\s*/i, '')
    .replace(/^(?:eu\s+)?(?:deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|mudei|troquei|passei|salvei|anotei|registrei)\s+/i, '')
    .replace(/^(?:a\s+minha|o\s+meu|minhas|meus|minha|meu|uma|um|a|o|as|os)\s+/i, '');

  // Strip location if attached
  for (const prep of LOCATION_PREPOSITIONS) {
    const idx = text.toLowerCase().indexOf(` ${prep} `);
    if (idx > 0) {
      text = text.substring(0, idx);
      break;
    }
  }

  // Strip purpose (para/pra) if followed by something not location
  const purposeIdx = text.search(/\b(?:para|pra)\b/i);
  if (purposeIdx > 0) {
    text = text.substring(0, purposeIdx);
  }

  // Strip trailing punctuation & leading pronouns
  text = text
    .replace(/^(?:a\s+minha|o\s+meu|minhas|meus|minha|meu|uma|um|a|o|as|os)\s+/i, '')
    .replace(/[?!.,;:]+$/g, '')
    .trim();

  return text;
}

export function inferEntities(text: string): string[] {
  const norm = normalize(text);
  const words = norm.match(/[a-z0-9]+/g) || [];
  const entities = new Set<string>();

  for (const word of words) {
    if (word.length >= 3 && !STOPWORDS.has(word)) {
      entities.add(word);
      if (SYNONYM_MAP[word]) {
        for (const s of SYNONYM_MAP[word]) {
          for (const sw of normalize(s).split(/\s+/)) {
            if (sw.length >= 3 && !STOPWORDS.has(sw)) entities.add(sw);
          }
        }
      }
    }
  }

  // Match multi-word synonyms
  for (const [key, list] of Object.entries(SYNONYM_MAP)) {
    if (norm.includes(normalize(key))) {
      entities.add(normalize(key));
      for (const item of list) entities.add(normalize(item));
    }
  }

  return [...entities];
}

export function inferCategory(subject: string, text: string): string {
  const q = normalize(`${subject} ${text}`);
  for (const [cat, words] of Object.entries(CATEGORY_SYNONYMS)) {
    for (const w of words) {
      if (q.includes(normalize(w))) return cat;
    }
  }
  return 'objeto';
}

export function parseMemory(input: string) {
  const text = input.trim();
  const valueMatch = text.match(/R\$\s*([\d.]+(?:,[\d]{1,2})?)/i);
  const location = extractLocation(text);
  const purpose = text.match(/(?:para|pra)\s+([^.,;!?]+)/i);
  const relative = text.match(/\b(hoje|amanhã|amanha|ontem|depois de amanhã|depois de amanha|semana que vem|mês que vem|mes que vem|daqui\s+\w+\s*(?:dias?|semanas?|meses?|anos?))\b/i);
  const subject = extractSubject(text);
  const entities = [...new Set([
    ...inferEntities(subject || text),
    ...inferEntities(text.match(/\b(?:CNH|RG|CPF|IPVA|CRLV)\b/gi)?.join(' ') || '')
  ])];

  const title = (subject || entities.slice(0, 3).join(' ') || 'Nova memória')
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    title,
    content: text,
    subject: subject || null,
    entities,
    location,
    purpose: purpose?.[1]?.trim() || null,
    value: valueMatch ? Number(valueMatch[1].replace('.', '').replace(',', '.')) : null,
    context: relative?.[1] || null,
    category: inferCategory(subject, text),
    confidence: 'high'
  };
}

// Split compound sentences like:
// "Guardei o passaporte no cofre e o cartão de crédito na gaveta"
// "Guardei a chave na cozinha e o RG na segunda gaveta"
export function splitCompoundStatements(input: string): string[] {
  const text = input.trim();
  // Split on phrases like " e guardei ", " e deixei ", ", e ", "; ", or " e o / e a "
  const parts = text.split(/(?:;\s*|,\s*(?:e\s+)?|\s+e\s+(?:guardei|deixei|coloquei|botei|pus)\s+|\s+e\s+tamb[eé]m\s+|\s+e\s+(?:o|a|meu|minha)\s+)/i);
  if (parts.length <= 1) return [text];

  const results: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    let part = parts[i].trim();
    if (i > 0 && !part.match(/^(?:guardei|deixei|coloquei|botei|pus|mudei)/i)) {
      part = `Guardei ${part}`;
    }
    if (part.length > 5) {
      results.push(part);
    }
  }
  return results.length ? results : [text];
}

export type QueryIntent = 
  | { type: 'item_query'; targetSubject: string; raw: string }
  | { type: 'location_query'; targetLocation: string; raw: string }
  | { type: 'category_query'; targetCategory: string; raw: string }
  | { type: 'history_query'; targetSubject: string; raw: string }
  | { type: 'reminder_query'; raw: string }
  | { type: 'reminder_create'; content: string; date: string | null; raw: string }
  | { type: 'statement'; raw: string }
  | { type: 'chat'; raw: string };

export function classifyIntent(text: string, previousContextSubject?: string | null): QueryIntent {
  const q = normalize(text);

  // 1. History Query ("Onde estava antes?", "Onde ficava a chave do carro antes?")
  if (/\b(antes|anteriormente|antigo|antiga|ficava antes|estava antes|onde estava antes)\b/.test(q)) {
    let subj = extractSubject(text);
    if (!subj || subj === 'antes' || subj.length < 2) {
      subj = previousContextSubject || '';
    }
    return { type: 'history_query', targetSubject: subj, raw: text };
  }

  // 2. Reminders
  if (looksLikeReminder(text)) {
    if (/\b(quais|meus lembretes|tem lembrete|o que tenho para|o que tenho pra)\b/.test(q)) {
      return { type: 'reminder_query', raw: text };
    }
    return { type: 'reminder_create', content: text, date: relativeDate(text), raw: text };
  }

  // 3. Location Query ("O que tem na garagem?", "O que está na segunda gaveta?", "O que eu deixei no escritório?")
  const locationMatch = q.match(/\b(?:o que\s+(?:tem|est[aá]|h[aá]|ficou|deixei|guardei)|quais\s+(?:coisas|objetos|itens|documentos)\s+(?:tem|est[aá]o|estao|ficou))\s+(?:na|no|em|em cima da|em cima do|dentro da|dentro do|embaixo da|embaixo do|no|na)\s+([a-z0-9\s]+?)(?:\?|$)/i)
    || q.match(/\b(?:o que\s+(?:est[aá]|tem)\s+(?:na|no|em|dentro da|dentro do|em cima da|em cima do))\s+([a-z0-9\s]+?)(?:\?|$)/i);

  if (locationMatch && locationMatch[1]) {
    const loc = locationMatch[1].trim();
    if (loc && !STOPWORDS.has(loc)) {
      return { type: 'location_query', targetLocation: loc, raw: text };
    }
  }

  // 4. Category Query ("Onde estão meus documentos?", "Quais são minhas chaves?", "Quais documentos estão cadastrados?", "O que eu tenho na garagem?")
  const categoryMatch = q.match(/\b(?:onde\s+est[aá]o\s+(?:meus|minhas|os|as)|quais\s+s[aã]o\s+(?:meus|minhas|os|as)|quais\s+|meus\s+)\s*(documentos|chaves|veiculos|carros|pets|remedios|cartoes|objetos|coisas)\b/i);
  if (categoryMatch && categoryMatch[1]) {
    const cat = categoryMatch[1].toLowerCase();
    const mapped = cat.startsWith('doc') ? 'documento' : cat.startsWith('chav') ? 'chave' : cat.startsWith('rem') ? 'remedio' : cat.startsWith('cart') ? 'financeiro' : cat.startsWith('pet') || cat.startsWith('cão') || cat.startsWith('cao') ? 'pet' : cat.startsWith('veic') || cat.startsWith('carro') ? 'veiculo' : 'objeto';
    return { type: 'category_query', targetCategory: mapped, raw: text };
  }

  // 5. Item Statement (Storing / Updating)
  if (looksLikeUpdate(text) || looksLikeStatement(text)) {
    return { type: 'statement', raw: text };
  }

  // 6. Item Query ("Cadê minha chave?", "Onde está a CNH?", "E o passaporte?")
  if (looksLikeQuestion(text) || q.startsWith('e o ') || q.startsWith('e a ') || q.startsWith('e meu ') || q.startsWith('e minha ')) {
    let subj = extractSubject(text);
    if (!subj && previousContextSubject) {
      subj = previousContextSubject;
    }
    return { type: 'item_query', targetSubject: subj || text, raw: text };
  }

  // 7. General chat
  return { type: 'chat', raw: text };
}

export function looksLikeQuestion(text: string): boolean {
  const q = normalize(text);
  return /\b(onde|cad[eê]|qual|quais|o que|que horas|quando|como|quem|tem|tenho|lembra|me lembra|voce lembra|o que sabe|mostra|por que|porque|porquê|quanto|quantos|e a|e o|e aquele|e aquela|e meu|e minha)\b/.test(q) || /\?$/.test(text.trim());
}

export function looksLikeReminder(text: string): boolean {
  const q = normalize(text);
  return /\b(me lembra|me recorda|lembrar|nao esquecer|nao esqueca|amanha|depois de amanha|semana que vem|mes que vem|lembrete|lembretes)\b/.test(q);
}

export function looksLikeStatement(text: string): boolean {
  const q = normalize(text);
  if (/^(oi|ola|olá|bom dia|boa tarde|boa noite|tudo bem|valeu|obrigado|obrigada|beleza|fechado|show|entendi|ok|ta bom|tá bom)\b/.test(q)) return false;
  return /\b(deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|salvei|anotei|registrei|fica no|fica na|ta no|ta na|esta no|esta na|mudei|troquei|passei)\b/.test(q);
}

export function looksLikeUpdate(text: string): boolean {
  const q = normalize(text);
  return /\b(agora|acabei de|mudei|troquei|passei|coloquei|deixei|guardei|ficou|fica)\b/.test(q) && !!extractLocation(text);
}

export function relativeDate(text: string): string | null {
  const q = normalize(text);
  const now = new Date();
  if (q.includes('depois de amanha')) now.setDate(now.getDate() + 2);
  else if (q.includes('amanha')) now.setDate(now.getDate() + 1);
  else if (q.includes('semana que vem')) now.setDate(now.getDate() + 7);
  else if (q.includes('mes que vem')) now.setMonth(now.getMonth() + 1);
  else if (q.includes('hoje')) {}
  else return null;
  now.setHours(9, 0, 0, 0);
  return now.toISOString();
}

export function memoryAgeDays(memory: any): number {
  const updated = new Date(memory?.updated_at || memory?.created_at || Date.now()).getTime();
  return Math.max(0, Math.floor((Date.now() - updated) / 86400000));
}

// Direct precision association score for specific item query
export function directItemScore(memory: any, querySubject: string): number {
  const qNorm = normalize(querySubject);
  const mSubjNorm = normalize(memory.subject || memory.title || '');
  const mContentNorm = normalize(memory.content || '');

  if (!qNorm) return 0;

  // Exact subject match
  if (mSubjNorm === qNorm) return 100;
  if (mSubjNorm.includes(qNorm) || qNorm.includes(mSubjNorm)) return 80;

  // Synonym check
  const synonyms = SYNONYM_MAP[qNorm] || [];
  for (const syn of synonyms) {
    const synNorm = normalize(syn);
    if (mSubjNorm.includes(synNorm) || synNorm.includes(mSubjNorm)) return 90;
    if (mContentNorm.includes(synNorm)) return 70;
  }

  // Inverted synonym check (if memory subject is in synonym list)
  for (const [key, synList] of Object.entries(SYNONYM_MAP)) {
    const keyNorm = normalize(key);
    if (qNorm.includes(keyNorm) || keyNorm.includes(qNorm)) {
      for (const s of synList) {
        if (mSubjNorm.includes(normalize(s)) || normalize(s).includes(mSubjNorm)) {
          return 85;
        }
      }
    }
  }

  // Entities match
  const qTokens = qNorm.split(/\s+/).filter(t => t.length >= 2 && !STOPWORDS.has(t));
  let tokenMatches = 0;
  for (const t of qTokens) {
    if ((memory.entities || []).some((e: string) => normalize(e).includes(t))) tokenMatches++;
    if (mSubjNorm.includes(t)) tokenMatches += 2;
    if (mContentNorm.includes(t)) tokenMatches++;
  }

  if (tokenMatches > 0) {
    return tokenMatches * 15;
  }

  return 0;
}

export function associationScore(memory: any, query: string): number {
  const q = normalize(query);
  const terms = q.split(/\s+/).map(t => normalize(t).replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')).filter(Boolean);
  const subject = normalize(memory.subject || memory.title || '');
  const text = normalize([
    memory.subject, memory.title, memory.content, memory.location, memory.purpose, memory.context, memory.category,
    ...(memory.entities || [])
  ].filter(Boolean).join(' '));

  let score = 0;
  let hasSubjectOrEntityMatch = false;

  for (const t of terms) {
    if (t.length < 2 || STOPWORDS.has(t)) continue;
    if (subject === t) {
      score += 40;
      hasSubjectOrEntityMatch = true;
    } else if (subject.includes(t)) {
      score += 20;
      hasSubjectOrEntityMatch = true;
    }

    if ((memory.entities || []).some((e: string) => normalize(e).includes(t))) {
      score += 15;
      hasSubjectOrEntityMatch = true;
    }

    // Boost synonyms
    if (SYNONYM_MAP[t]) {
      for (const syn of SYNONYM_MAP[t]) {
        if (subject.includes(normalize(syn)) || text.includes(normalize(syn))) {
          score += 25;
          hasSubjectOrEntityMatch = true;
        }
      }
    }

    if (text.includes(t)) score += 4;
  }

  if (subject && q.includes(subject)) {
    score += 40;
    hasSubjectOrEntityMatch = true;
  }

  // If there is zero subject/entity/synonym match (only coincidental location/context word), do not qualify as fallback item
  if (!hasSubjectOrEntityMatch) {
    return 0;
  }

  return score;
}
