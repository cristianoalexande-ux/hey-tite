import { IntentResult, CoreMemory } from './types.js';
import { normalize, extractEntitiesAndAttributes, STOPWORDS } from './entityEngine.js';
import { parseRelativeDate, parseComprehensiveTime } from './temporalEngine.js';
import { ContextEngine } from './contextEngine.js';

export function extractLocation(input: string): string | null {
  const norm = normalize(input);
  const LOCATION_PREPOSITIONS = [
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

  // Check relocation pattern: "mudei / passei / troquei X para/pra/pro Y"
  const relockMatch = norm.match(/\b(?:mudei|passei|troquei|coloquei|guardei|botei|pus)\s+.+?\s+(?:para a|para o|pra|pro|para|na|no|em|em cima da|em cima do|dentro da|dentro do|embaixo da|embaixo do)\s+([a-z0-9\s]+?)(?:$|[.,;!?]|\s+(?:ontem|hoje|porque))/i);
  if (relockMatch && relockMatch[1]) {
    let loc = relockMatch[1].trim();
    if (loc && !STOPWORDS.has(loc)) {
      for (const prep of LOCATION_PREPOSITIONS) {
        if (norm.includes(` ${prep} ${loc}`)) {
          return `${prep} ${loc}`.replace(/\s+/g, ' ').trim();
        }
      }
      return loc;
    }
  }

  for (const prep of LOCATION_PREPOSITIONS) {
    const regex = new RegExp(`\\b${prep}\\s+([a-z0-9\\s]{2,50}?)(?:\\s+(?:ontem|hoje|porque|pois|e\\s+guardei|e\\s+deixei|$|[.,;!?]))`, 'i');
    const m = norm.match(regex);
    if (m?.[1]) {
      const loc = m[1].trim();
      if (loc && !STOPWORDS.has(loc) && loc.length >= 2) {
        return `${prep} ${loc}`.replace(/\s+/g, ' ').trim();
      }
    }
  }

  for (const prep of LOCATION_PREPOSITIONS) {
    const regex = new RegExp(`\\b${prep}\\s+([a-z0-9\\s]{2,50})$`, 'i');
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

export function parseStatementToMemory(input: string, source: 'voice' | 'chat' | 'photo' | 'manual' = 'chat'): Partial<CoreMemory> {
  const text = input.trim();
  const location = extractLocation(text);
  const extracted = extractEntitiesAndAttributes(text);
  const reminderInfo = parseComprehensiveTime(text);
  const now = new Date().toISOString();

  // Determine hierarchical location if applicable (e.g. casa -> cozinha -> gaveta 2)
  const hierarchy: string[] = [];
  if (location) {
    const parts = location.split(/\b(?:na|no|em|dentro da|dentro do|em cima da|em cima do|gaveta)\b/i).map(s => s.trim()).filter(Boolean);
    if (parts.length > 1) hierarchy.push(...parts);
  }

  return {
    subject: extracted.subject,
    title: extracted.subject,
    content: text,
    type: reminderInfo.iso ? 'reminder' : extracted.type,
    category: extracted.category,
    location,
    previous_locations: [],
    attributes: {
      brand: extracted.brand,
      color: extracted.color,
      model: extracted.model,
      nickname: extracted.nickname,
      owner: extracted.owner,
      hierarchy: hierarchy.length ? hierarchy : undefined
    },
    entities: extracted.entities,
    aliases: extracted.aliases,
    relations: [],
    history: [],
    reminder_at: reminderInfo.iso,
    observed_at: now,
    created_at: now,
    updated_at: now,
    confidence: 'high',
    source,
    status: 'active'
  };
}

export function classifyUserIntent(
  text: string,
  userId: string,
  contextEngine: ContextEngine
): IntentResult {
  const q = normalize(text);

  // 0. Pending confirmation check ("sim", "confirmo", "não", "cancela")
  const pending = contextEngine.getPendingConfirmation(userId);
  if (pending) {
    if (/\b(sim|confirmo|pode apagar|pode excluir|deleta|claro|com certeza|pode|confirma)\b/.test(q)) {
      return { type: 'confirmation_response', confirmed: true, raw: text };
    }
    if (/\b(nao|não|cancela|deixa|deixa quieto|esquece|para|abortar)\b/.test(q)) {
      return { type: 'confirmation_response', confirmed: false, raw: text };
    }
  }

  // 1. Time / Clock Query: "Que horas são?", "Qual a hora?", "Que dia é hoje?", "Data de hoje", "Hora atual"
  if (/\b(que horas sao|que horas são|que hora e|que hora é|qual a hora|que horas|hora atual|horario atual|data de hoje|que dia e hoje|que dia é hoje|me diz as horas|horas agora)\b/i.test(q)) {
    return { type: 'time_query', raw: text };
  }

  // 2. Calculator: "Quanto é 150 vezes 12?", "Quanto é 20 + 25?", "Quanto dá 50 + 50?", "Calcula 200 / 4"
  const isCalcMath = /\b(?:quanto\s+(?:[ée]|d[aá])|calcula|calcule|conta de|resultado de)\b/i.test(q) ||
    /^\s*\d+[\d\s+\-*/().%x^vezesmaisdivididosobre]+\d+\s*\??$/i.test(q) ||
    /\b\d+\s*(?:\+|\-|\*|\/|x|vezes|mais|menos|dividido por|\%)\s*\d+\b/i.test(q);
  if (isCalcMath) {
    return { type: 'calculator', expression: text, raw: text };
  }

  // 3. Reminders Cancel / Complete
  if (/\b(concluir lembrete|cancelar lembrete|apagar lembrete|remover lembrete|cancela o lembrete|conclui o lembrete|excluir lembrete)\b/i.test(q)) {
    return { type: 'reminder_cancel', targetContent: text, raw: text };
  }

  // 4. Memory Deletion / Exclude
  if (/\b(?:apagar|apaga|excluir|exclui|deletar|deleta|remover|remove|esquecer|esquece)\s+(?:a|o|minha|meu|as|os)?\s*(?:memoria|memória|registro|anotação|anotacao|lembrança|chave|carro|documento|cnh|rg|passaporte|carteira|remédio|remedio)\b/i.test(q)) {
    const cleanSubj = text.replace(/^(?:hey\s+titi|titi)?[,!:\s]*(?:apagar|apaga|excluir|exclui|deletar|deleta|remover|remove|esquecer|esquece)\s+(?:a|o|minha|meu|as|os)?\s*(?:memoria de|memória de|registro de)?\s*/i, '').trim();
    return { type: 'memory_delete', targetSubject: cleanSubj, raw: text };
  }

  // 5. Graph queries: "O que você sabe sobre meu carro?", "O que você sabe sobre o Rex?"
  const graphMatch = q.match(/\b(?:o que\s+(?:voce|você)\s+sabe\s+sobre|o que\s+tem\s+relacionado\s+(?:a|ao)|me\s+fala\s+do|me\s+fala\s+da)\s+([a-z0-9\s]+?)(?:\?|$)/i);
  if (graphMatch && graphMatch[1]) {
    const rootEntity = graphMatch[1].replace(/^(?:meu|minha|o|a|os|as)\s+/i, '').trim();
    return { type: 'graph_query', rootEntity, raw: text };
  }

  // 6. History Query: "Onde estava minha chave antes?", "Onde ficava antes?", "E antes?"
  if (/\b(antes|anteriormente|antigo|antiga|ficava antes|estava antes|onde estava antes|e antes|onde ficava antes)\b/i.test(q)) {
    const followUp = contextEngine.resolveFollowUpSubject(userId, text);
    return { type: 'history_query', targetSubject: followUp.subject, raw: text };
  }

  // 7. Reminders Create / Query
  if (/\b(me lembra|me recorda|lembrar|nao esquecer|nao esqueca|lembrete|lembretes|agendar|avisa)\b/i.test(q)) {
    if (/\b(quais|meus lembretes|tem lembrete|o que tenho para|o que tenho pra|minha agenda)\b/.test(q)) {
      return { type: 'reminder_query', raw: text };
    }
    const timeParsed = parseComprehensiveTime(text);
    return {
      type: 'reminder_create',
      content: text.replace(/^(?:hey\s+titi|titi)?[,!:\s]*(?:me lembra de|me lembra pra|me lembra|lembrar de|lembrete de|lembrete:)\s*/i, '').trim() || text,
      reminderAt: timeParsed.iso,
      recurrence: timeParsed.recurrence,
      raw: text
    };
  }

  // 8. User Preferences: "Eu gosto de trabalhar de manhã", "Minha preferência é...", "Gosto de café sem açúcar"
  if (/\b(eu gosto de|minha preferencia|meu gosto|prefiro|nao gosto de|costumo|tenho costume de)\b/.test(q)) {
    return { type: 'preference_save', preferenceKey: 'habito', preferenceValue: text, raw: text };
  }

  // 9. Ideas / Titi Inbox
  if (/\b(tive uma ideia|anota uma ideia|ideia:|insight:|tive um pensamento)\b/i.test(text) || q.startsWith('ideia ')) {
    const cleanIdea = text.replace(/^(?:hey\s+titi|titi)?[,!:\s]*(?:tive uma ideia(?: para| pra| de)?|anota uma ideia:|ideia:?)\s*/i, '').trim();
    return { type: 'idea_create', title: cleanIdea.slice(0, 50), content: cleanIdea || text, raw: text };
  }

  // 10. Location query: "O que tem na garagem?", "O que deixei na sala?"
  const locMatch = q.match(/\b(?:o que\s+(?:tem|est[aá]|h[aá]|ficou|deixei|guardei)|quais\s+(?:coisas|objetos|itens|documentos)\s+(?:tem|est[aá]o|estao|ficou))\s+(?:na|no|em|em cima da|em cima do|dentro da|dentro do|embaixo da|embaixo do|no|na)\s+([a-z0-9\s]+?)(?:\?|$)/i);
  if (locMatch && locMatch[1]) {
    const loc = locMatch[1].trim();
    if (loc && !STOPWORDS.has(loc)) {
      return { type: 'location_query', targetLocation: loc, raw: text };
    }
  }

  // 11. Category query: "Onde estão meus documentos?", "Quais são minhas chaves?"
  const catMatch = q.match(/\b(?:onde\s+est[aá]o\s+(?:meus|minhas|os|as)|quais\s+s[aã]o\s+(?:meus|minhas|os|as)|quais\s+|meus\s+)\s*(documentos|chaves|veiculos|carros|pets|remedios|cartoes|objetos|coisas|ideias)\b/i);
  if (catMatch && catMatch[1]) {
    const cat = catMatch[1].toLowerCase();
    const mapped = cat.startsWith('doc') ? 'documento' : cat.startsWith('chav') ? 'chave' : cat.startsWith('rem') ? 'remedio' : cat.startsWith('cart') ? 'financeiro' : cat.startsWith('pet') || cat.startsWith('cão') || cat.startsWith('cao') ? 'pet' : cat.startsWith('veic') || cat.startsWith('carro') ? 'veiculo' : cat.startsWith('idei') ? 'ideia' : 'objeto';
    return { type: 'category_query', targetCategory: mapped, raw: text };
  }

  // 12. Statement Update / Correction: "Agora coloquei minha carteira na cômoda", "Mudei a chave do carro para a mesa", "Não, falei errado. A chave tá na sala", "Agora meu carro é um Corolla"
  const isQuestionPrefix = /^(?:onde|cad[eê]|qual|quais|o que|quando|como|quem)\b/i.test(q) || (text.trim().endsWith('?') && !/\b(coloquei|guardei|botei|pus|deixei|mudei|troquei)\b/i.test(q));
  const isCorrection = !isQuestionPrefix && /\b(nao|não|errado|errei|confundi|corrigindo|na verdade|mudei|troquei|passei)\b/.test(q) && (!!extractLocation(text) || /\b(meu carro|minha moto|meu cachorro|meu gato|meu celular|meu numero|meu telefone)\s+[ée]\s+/i.test(q));
  const isUpdate = !isQuestionPrefix && (
    (/\b(mudei|troquei|passei|mudei de lugar)\b/.test(q) || isCorrection) ||
    (/\b(agora|acabei de)\b/.test(q) && (/\b(coloquei|guardei|botei|pus|deixei|ta na|tá na|ta no|tá no|esta na|está na|esta no|está no)\b/.test(q) || /\b[ée]\s+um\b/.test(q) || /\b[ée]\s+uma\b/.test(q)))
  );
  if (isUpdate) {
    const parsed = parseStatementToMemory(text);
    return { type: 'statement_update', parsed, raw: text };
  }

  // 13. Statement Save: "Guardei minha chave...", "Minha CNH está na segunda gaveta", "Meu carro é um Civic"
  const isIdentityStatement = !isQuestionPrefix && /^(?:o\s+)?(?:meu|minha)\s+([a-z0-9\s]+?)\s+(?:[ée]|se\s+chama)\s+([a-z0-9\s]+)$/i.test(q);
  const isStatement = !isQuestionPrefix && (/\b(deixei|guardei|coloquei|botei|pus|puz|guardo|coloco|deixo|salvei|anotei|registrei|fica no|fica na|ta no|ta na|esta no|esta na|esta em cima|tá em cima|coloquei em cima|guardei em cima)\b/.test(q) || isIdentityStatement);
  if (isStatement && !q.includes('onde') && !q.includes('cadê') && !q.includes('cade') && !q.startsWith('qual ') && !q.startsWith('quais ')) {
    const parsed = parseStatementToMemory(text);
    return { type: 'statement_save', parsed, raw: text };
  }

  // 14. Item Query, Follow-up, or Disambiguation Option Reply
  const ctx = contextEngine.getContext(userId);
  const words = q.split(/\s+/).filter(Boolean);
  const isFollowUpPattern = q.startsWith('e a ') || q.startsWith('e o ') || q.startsWith('e meu ') || q.startsWith('e minha ') || q.startsWith('e aquele ') || q.startsWith('e aquela ');
  const isDisambiguationReply = (ctx.recentTurns.length > 0 && (ctx.recentTurns[ctx.recentTurns.length - 1].intent === 'clarify' || ctx.recentTurns[ctx.recentTurns.length - 1].intent === 'item_query')) && words.length <= 4 && !isStatement && !isUpdate;

  const isMemoryQuestion = /\b(onde|cad[eê]|qual|quais|o que|quando|como|quem|tem|tenho|lembra|me lembra|voce lembra|e a|e o|e aquele|e aquela|e meu|e minha)\b/.test(q) &&
    /\b(chave|carro|veiculo|moto|documento|cnh|rg|cpf|passaporte|carteira|remedio|medicamento|pet|cachorro|gato|coisa|objeto|pasta|gaveta|sala|quarto|cozinha|garagem|mesa)\b/.test(q);

  if (isMemoryQuestion || isFollowUpPattern || isDisambiguationReply) {
    const followUp = contextEngine.resolveFollowUpSubject(userId, text);
    return { type: 'item_query', targetSubject: followUp.subject, isFollowUp: followUp.isFollowUp, raw: text };
  }

  // 15. General Chat
  return { type: 'chat', raw: text };
}
