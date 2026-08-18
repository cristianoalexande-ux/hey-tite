import { CoreMemory } from './types.js';
import { formatAgeFriendly } from './temporalEngine.js';
import { normalize } from './entityEngine.js';

export function cleanHumanSubject(subjectOrContent: string): string {
  let s = (subjectOrContent || '').trim();
  s = s
    .replace(/^(?:eu\s+)?(?:deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|mudei|troquei|está|esta|fica|ficou|tinha|tenho|tava|estava)\s+/i, '')
    .replace(/^(?:a minha|o meu|minhas|meus|minha|meu|uma|um|a|o|as|os)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > 60) s = 'isso';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function possessiveFor(subject: string): string {
  const q = normalize(subject);
  const feminine = /^(cnh|rg|cpf|coleira|carteira|mochila|correntinha|chave|garrafa|caixa|bolsa|mala|agenda|senha|documentacao|documentação|bicicleta|casa|moto|motocicleta|identidade|habilitacao|ideia)/i;
  return feminine.test(q) ? 'Sua' : 'Seu';
}

const WITTY_COMMENTS = [
  'Dessa vez você lembrou, hein? 😎',
  'Você deixa isso aí direto, hein? 😂',
  'Se não fosse por mim, você tava procurando até amanhã. 😂',
  'Pelo menos não perdeu! 😉',
  'Tá guardadinho lá.',
  'Tá seguro lá.'
];

export function buildDirectItemAnswer(memory: CoreMemory, queryText?: string): string {
  const subject = cleanHumanSubject(memory.subject || memory.title);
  const poss = possessiveFor(subject);
  const location = (memory.location || '').trim();
  const age = formatAgeFriendly(memory.updated_at || memory.created_at);

  if (!location) {
    return `${poss} ${subject.toLowerCase()} está cadastrado, mas sem local exato registrado.`;
  }

  // Preposition adjustment for natural reading
  let locPhrase = location;
  if (!/^(na|no|em|em cima|dentro|embaixo|debaixo|ao lado|atras|sobre|perto)/i.test(locPhrase)) {
    locPhrase = `na ${locPhrase}`;
  }

  // If memory is very recent (less than 2 minutes)
  if (age.isFresh && age.text.includes('acabou')) {
    return `Tá ${locPhrase}. Você acabou de colocar lá.`;
  }

  // If memory is older than 15 days, add friendly context
  if (age.days >= 15) {
    return `${poss} ${subject.toLowerCase()} tá ${locPhrase}. ${age.text}.`;
  }

  return `Tá ${locPhrase}.`;
}

export function buildDisambiguationAnswer(options: string[]): string {
  if (options.length === 2) {
    const clean0 = cleanHumanSubject(options[0]);
    const clean1 = cleanHumanSubject(options[1]);
    return `Qual você procura? O ${clean0} ou o ${clean1}?`;
  }
  return `Qual delas você procura? ${options.map(o => cleanHumanSubject(o)).join(', ')}?`;
}

export function buildHistoryAnswer(memory: CoreMemory): string {
  const subject = cleanHumanSubject(memory.subject || memory.title);
  const poss = possessiveFor(subject);
  const prevLocations = memory.previous_locations || [];

  if (prevLocations.length === 0) {
    return `${poss} ${subject.toLowerCase()} está ${memory.location || 'lá'} desde que você me falou a primeira vez.`;
  }

  const lastPrev = prevLocations[prevLocations.length - 1];
  return `Antes estava ${lastPrev}. Agora tá ${memory.location || 'no novo lugar'}.`;
}

export function buildLocationAnswer(locationName: string, memories: CoreMemory[]): string {
  if (!memories.length) {
    return `Não encontrei nada registrado em "${locationName}".`;
  }

  const items = memories.map(m => cleanHumanSubject(m.subject || m.title));
  if (items.length === 1) {
    const item = items[0];
    return `Em ${locationName} você guardou: ${possessiveFor(item).toLowerCase()} ${item.toLowerCase()}.`;
  }

  const lastItem = items.pop();
  return `Em ${locationName} você guardou: ${items.map(i => `${possessiveFor(i).toLowerCase()} ${i.toLowerCase()}`).join(', ')} e ${possessiveFor(lastItem!).toLowerCase()} ${lastItem!.toLowerCase()}.`;
}

export function buildCategoryAnswer(categoryName: string, memories: CoreMemory[]): string {
  if (!memories.length) {
    return `Você ainda não cadastrou nada na categoria ${categoryName}.`;
  }

  const catLabels: Record<string, string> = {
    documento: 'documentos',
    chave: 'chaves',
    veiculo: 'veículos',
    pet: 'pets',
    remedio: 'remédios',
    financeiro: 'itens financeiros',
    ideia: 'ideias',
    objeto: 'itens'
  };

  const label = catLabels[categoryName] || 'itens';
  const lines = memories.map(m => {
    const name = cleanHumanSubject(m.subject || m.title);
    return m.location ? `• ${name} (${m.location})` : `• ${name}`;
  });

  return `Seus ${label} registrados:\n${lines.join('\n')}`;
}

export function buildGraphAnswer(topic: string, memories: CoreMemory[]): string {
  if (!memories.length) {
    return `Ainda não tenho muitas informações conectadas sobre "${topic}". Me conta mais que eu organizo tudo!`;
  }

  const lines = memories.map(m => {
    const name = cleanHumanSubject(m.subject || m.title);
    return m.location ? `• ${name}: tá ${m.location}` : `• ${name}`;
  });

  return `Tudo que sei sobre seu ${topic}:\n${lines.join('\n')}`;
}
