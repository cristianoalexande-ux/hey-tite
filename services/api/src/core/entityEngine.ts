import { EntityType } from './types.js';

export function normalize(text: string): string {
  return (text || '')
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
  'chave do carro': ['chave do veiculo', 'chave do automovel', 'chave do carro', 'chave principal'],
  'chave reserva': ['chave reserva', 'chave suplente', 'segunda chave', 'reserva', 'copia da chave'],
  'chave de casa': ['chave da casa', 'chave do portao', 'chave da porta', 'chave de casa', 'chave'],
  'documento do carro': ['crlv', 'documentos do carro', 'documento do veiculo', 'ipva', 'seguro do carro', 'documento do automovel'],
  'documentos do carro': ['crlv', 'documento do carro', 'documento do veiculo', 'ipva'],
  'seguro do carro': ['apolice', 'apolice do seguro', 'seguro', 'seguro auto'],
  coleira: ['coleira do cachorro', 'coleira do rex', 'coleira do cao', 'guia do cachorro', 'coleira'],
  'coleira do cachorro': ['coleira', 'coleira do rex', 'guia do cachorro'],
  'cartao de credito': ['cartao', 'cartao do banco', 'cartao de debito', 'cartao de credito', 'cartao visa', 'cartao mastercard'],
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
  pet: ['cachorro', 'gato', 'bicho de estimacao', 'pet', 'rex'],
  remedio: ['medicamento', 'remedios', 'medicamentos', 'comprimido', 'pilula', 'remedio'],
  tenis: ['sapato', 'sneaker', 'calcado', 'tenis']
};

export const CATEGORY_MAP: Record<string, string[]> = {
  documento: ['documento', 'documentos', 'cnh', 'rg', 'cpf', 'passaporte', 'contrato', 'certidao', 'comprovante', 'crlv', 'apolice', 'seguro'],
  chave: ['chave', 'chaves', 'chaveiro', 'chave do carro', 'chave de casa', 'chave reserva', 'chave do portao', 'chave suplente'],
  veiculo: ['carro', 'moto', 'veiculo', 'automovel', 'bicicleta', 'bike', 'capacete', 'motocicleta'],
  pet: ['cachorro', 'gato', 'pet', 'coleira', 'racao', 'rex', 'cao', 'cão', 'felino', 'veterinario'],
  financeiro: ['cartao', 'dinheiro', 'conta', 'boleto', 'ipva', 'banco', 'pix', 'nota', 'cheque'],
  eletronico: ['celular', 'telefone', 'computador', 'notebook', 'carregador', 'fone', 'tablet', 'macbook', 'mouse', 'teclado'],
  remedio: ['remedio', 'medicamento', 'comprimido', 'vitamina', 'receita', 'pomada'],
  vestuario: ['tenis', 'sapato', 'casaco', 'jaqueta', 'camisa', 'mochila', 'bolsa', 'bone', 'relogio', 'oculos'],
  casa: ['ferramenta', 'caixa', 'mala', 'controle', 'toalha', 'livro', 'caderno'],
  ideia: ['ideia', 'pensamento', 'projeto', 'insight', 'plano']
};

export const KNOWN_BRANDS = ['adidas', 'nike', 'puma', 'apple', 'samsung', 'dell', 'sony', 'honda', 'yamaha', 'fiat', 'volkswagen', 'chevrolet', 'toyota', 'hyundai', 'ford'];
export const KNOWN_COLORS = ['preto', 'preta', 'branco', 'branca', 'azul', 'vermelho', 'vermelha', 'amarelo', 'amarela', 'verde', 'cinza', 'marrom', 'rosa', 'dourado', 'prata'];

export interface ExtractedEntityAttributes {
  subject: string;
  brand?: string | null;
  color?: string | null;
  model?: string | null;
  nickname?: string | null;
  owner?: string | null;
  type: EntityType;
  category: string;
  entities: string[];
  aliases: string[];
}

export function extractEntitiesAndAttributes(text: string): ExtractedEntityAttributes {
  const norm = normalize(text);
  const words = norm.split(/\s+/).filter(Boolean);

  let brand: string | null = null;
  for (const b of KNOWN_BRANDS) {
    if (norm.includes(b)) {
      brand = b.charAt(0).toUpperCase() + b.slice(1);
      break;
    }
  }

  let color: string | null = null;
  for (const c of KNOWN_COLORS) {
    if (words.includes(c)) {
      color = c;
      break;
    }
  }

  let owner: string | null = null;
  const ownerMatch = text.match(/\b(?:do|da|com\s+o|com\s+a|com\s+meu|com\s+minha)\s+(meu pai|minha mãe|minha mae|meu irmão|meu irmao|minha irmã|minha irma|minha esposa|meu marido|meu filho|minha filha|[A-Z][a-z]+)\b/i);
  if (ownerMatch?.[1]) {
    owner = ownerMatch[1].trim();
  }

  // Base subject extraction
  let subject = text.trim();
  subject = subject.replace(/^["“”']+|["“”']+$/g, '');
  while (/^(?:\s*(?:hey\s+titi|titi)|não|nao|falei errado|errei|me confundi|corrigindo|na verdade|opa|ops|desculpa|ei|tá|ta)[,!.:\s]*/i.test(subject)) {
    const before = subject;
    subject = subject.replace(/^(?:\s*(?:hey\s+titi|titi)|não|nao|falei errado|errei|me confundi|corrigindo|na verdade|opa|ops|desculpa|ei|tá|ta)[,!.:\s]*/i, '').trim();
    if (subject === before) break;
  }
  subject = subject
    .replace(/^(?:onde\s+(?:está|esta|ficou|fica|tá|ta|deixei|guardei)|cad[eê]\s+(?:o|a|os|as|meu|minha|meus|minhas)?|qual\s+(?:é\s+o|e\s+o|é\s+a|e\s+a|é|e)|qual\s+|quais\s+são\s+|quais\s+|me\s+diz\s+(?:onde\s+está|onde\s+esta|cad[eê])|você\s+lembra\s+onde\s+(?:está|esta)|voce\s+lembra\s+onde\s+(?:está|esta)|e\s+(?:o|a|meu|minha|meus|minhas|aquele|aquela)\s+)\s*/i, '')
    .replace(/^(?:agora|acabei de|já|ja)?\s*(?:eu\s+)?(?:deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|mudei|troquei|passei|salvei|anotei|registrei)\s+/i, '')
    .replace(/^(?:a\s+minha|o\s+meu|minhas|meus|minha|meu|uma|um|a|o|as|os)\s+/i, '');

  // Strip prepositions
  const preps = ['em cima da', 'em cima do', 'em cima de', 'dentro da', 'dentro do', 'embaixo da', 'embaixo do', 'na', 'no', 'em', 'para a', 'para o', 'para', 'pro', 'pra'];
  for (const prep of preps) {
    const idx = subject.toLowerCase().indexOf(` ${prep} `);
    if (idx > 0) {
      subject = subject.substring(0, idx);
      break;
    }
  }

  subject = subject
    .replace(/^(?:agora|acabei de|já|ja)?\s*(?:eu\s+)?(?:deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|mudei|troquei|passei|salvei|anotei|registrei)\s+/i, '')
    .replace(/^(?:a\s+minha|o\s+meu|minhas|meus|minha|meu|uma|um|a|o|as|os)\s+/i, '')
    .replace(/\s+(?:est[aá]|t[aá]|fica|ficou|tava|estava)(?:$|\s|[.,;!?])/i, '')
    .replace(/[?!.,;:]+$/g, '')
    .trim();

  // Deduce entity type & category
  const subjNorm = normalize(subject || text);
  let type: EntityType = 'object';
  let category = 'objeto';

  if (subjNorm.includes('ideia') || subjNorm.includes('pensamento') || text.toLowerCase().includes('tive uma ideia')) {
    type = 'idea';
    category = 'ideia';
  } else if (/\b(cnh|rg|cpf|passaporte|documento|certidao|contrato|crlv|ipva|apolice)\b/.test(subjNorm)) {
    type = 'document';
    category = 'documento';
  } else if (/\b(carro|moto|motocicleta|veiculo|automovel|bicicleta|bike)\b/.test(subjNorm)) {
    type = 'vehicle';
    category = 'veiculo';
  } else if (/\b(cachorro|gato|pet|rex|cao|cão|felino|coleira|racao)\b/.test(subjNorm)) {
    type = 'pet';
    category = 'pet';
  } else if (/\b(chave|chaveiro|reserva)\b/.test(subjNorm)) {
    type = 'object';
    category = 'chave';
  } else if (/\b(cartao|dinheiro|banco|pix|conta)\b/.test(subjNorm)) {
    type = 'object';
    category = 'financeiro';
  } else if (/\b(remedio|medicamento|comprimido|vitamina)\b/.test(subjNorm)) {
    type = 'object';
    category = 'remedio';
  } else if (/\b(tenis|sapato|mochila|jaqueta|casaco)\b/.test(subjNorm)) {
    type = 'object';
    category = 'vestuario';
  }

  // Generate aliases & entity tokens
  const entitiesSet = new Set<string>();
  const aliasesSet = new Set<string>();

  if (subject) {
    aliasesSet.add(subject.toLowerCase());
    for (const w of normalize(subject).split(/\s+/)) {
      if (w.length >= 3 && !STOPWORDS.has(w)) entitiesSet.add(w);
    }
  }

  // Synonym expansions
  for (const [key, synList] of Object.entries(SYNONYM_MAP)) {
    const keyNorm = normalize(key);
    if (subjNorm === keyNorm || (keyNorm.includes(' ') && subjNorm.includes(keyNorm))) {
      aliasesSet.add(key);
      for (const s of synList) {
        aliasesSet.add(s);
        for (const token of normalize(s).split(/\s+/)) {
          if (token.length >= 3 && !STOPWORDS.has(token)) entitiesSet.add(token);
        }
      }
    } else if (!keyNorm.includes(' ') && subjNorm.split(/\s+/).includes(keyNorm)) {
      aliasesSet.add(key);
      for (const s of synList) {
        aliasesSet.add(s);
        for (const token of normalize(s).split(/\s+/)) {
          if (token.length >= 3 && !STOPWORDS.has(token)) entitiesSet.add(token);
        }
      }
    }
  }

  if (brand) entitiesSet.add(brand.toLowerCase());
  if (color) entitiesSet.add(color.toLowerCase());
  if (owner) entitiesSet.add(normalize(owner));

  return {
    subject: subject || 'Item',
    brand,
    color,
    model: null,
    nickname: null,
    owner,
    type,
    category,
    entities: [...entitiesSet],
    aliases: [...aliasesSet]
  };
}

export function isDistinctObject(a: { subject?: string; attributes?: any; content?: string }, b: { subject?: string; attributes?: any; content?: string }): boolean {
  const normA = normalize(`${a.subject || ''} ${a.content || ''}`);
  const normB = normalize(`${b.subject || ''} ${b.content || ''}`);

  // Check if brands differ (e.g. Adidas vs Nike)
  for (const b1 of KNOWN_BRANDS) {
    if (normA.includes(b1)) {
      for (const b2 of KNOWN_BRANDS) {
        if (b1 !== b2 && normB.includes(b2)) return true;
      }
    }
  }

  // Check if colors differ on otherwise identical item (e.g. tênis preto vs tênis branco)
  for (const c1 of KNOWN_COLORS) {
    if (normA.includes(c1)) {
      for (const c2 of KNOWN_COLORS) {
        if (c1 !== c2 && normB.includes(c2)) return true;
      }
    }
  }

  // Check if "reserva" differs from standard
  const aReserva = normA.includes('reserva');
  const bReserva = normB.includes('reserva');
  if (aReserva !== bReserva) return true;

  return false;
}

export function extractSubject(text: string): string {
  return extractEntitiesAndAttributes(text).subject;
}
