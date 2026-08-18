import { CoreMemory } from './types.js';
import { normalize, SYNONYM_MAP, STOPWORDS, isDistinctObject } from './entityEngine.js';

export function splitCompoundStatements(input: string): string[] {
  const text = input.trim();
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

export function directScore(memory: CoreMemory, querySubject: string): number {
  const qNorm = normalize(querySubject);
  const mSubjNorm = normalize(memory.subject || memory.title || '');
  const mContentNorm = normalize(memory.content || '');

  if (!qNorm) return 0;

  // Exact subject match
  if (mSubjNorm === qNorm) return 100;
  if (mSubjNorm.includes(qNorm) || qNorm.includes(mSubjNorm)) return 85;

  // Brand / Attribute match (e.g. "adidas" -> "tenis adidas")
  if (memory.attributes?.brand && qNorm.includes(memory.attributes.brand.toLowerCase())) {
    return 95;
  }
  if (memory.attributes?.color && qNorm.includes(memory.attributes.color.toLowerCase())) {
    return 90;
  }

  // Synonym check
  const synonyms = SYNONYM_MAP[qNorm] || [];
  for (const syn of synonyms) {
    const synNorm = normalize(syn);
    if (mSubjNorm.includes(synNorm) || synNorm.includes(mSubjNorm)) return 92;
    if (mContentNorm.includes(synNorm)) return 75;
  }

  // Inverted synonym check
  for (const [key, synList] of Object.entries(SYNONYM_MAP)) {
    const keyNorm = normalize(key);
    if (qNorm.includes(keyNorm) || keyNorm.includes(qNorm)) {
      for (const s of synList) {
        if (mSubjNorm.includes(normalize(s)) || normalize(s).includes(mSubjNorm)) {
          return 88;
        }
      }
    }
  }

  // Entities & Aliases match
  const qTokens = qNorm.split(/\s+/).filter(t => t.length >= 2 && !STOPWORDS.has(t));
  let tokenMatches = 0;
  for (const t of qTokens) {
    if ((memory.entities || []).some(e => normalize(e).includes(t))) tokenMatches++;
    if ((memory.aliases || []).some(a => normalize(a).includes(t))) tokenMatches += 2;
    if (mSubjNorm.includes(t)) tokenMatches += 2;
  }

  if (tokenMatches > 0) {
    return Math.min(tokenMatches * 15, 70);
  }

  return 0;
}

export function searchMemories(
  query: string,
  memories: CoreMemory[]
): {
  topMatch: CoreMemory | null;
  candidates: CoreMemory[];
  isDisambiguationNeeded: boolean;
  disambiguationOptions: string[];
} {
  const scored = memories
    .map(m => ({ memory: m, score: directScore(m, query) }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      topMatch: null,
      candidates: [],
      isDisambiguationNeeded: false,
      disambiguationOptions: []
    };
  }

  const topMatch = scored[0].memory;
  const maxScore = scored[0].score;

  // Filter close score candidates (e.g. within 5% of top score)
  const closeCandidates = scored
    .filter(x => x.score >= maxScore * 0.95)
    .map(x => x.memory);

  // Check if multiple candidates are distinct entities with the same base name (e.g. Tênis Adidas vs Tênis Nike, Chave do carro vs Chave de casa)
  if (closeCandidates.length > 1) {
    const isDistinct = isDistinctObject(closeCandidates[0], closeCandidates[1]);
    const qNorm = normalize(query);
    const isGenericQuery = qNorm === 'tenis' || qNorm === 'chave' || qNorm === 'documento' || qNorm === 'cartao';

    if (isDistinct || isGenericQuery) {
      const options = closeCandidates.slice(0, 3).map(m => {
        const brand = m.attributes?.brand;
        const color = m.attributes?.color;
        if (brand) return `${m.subject} ${brand}`;
        if (color) return `${m.subject} ${color}`;
        return m.subject;
      });

      return {
        topMatch: null,
        candidates: closeCandidates,
        isDisambiguationNeeded: true,
        disambiguationOptions: options
      };
    }
  }

  return {
    topMatch,
    candidates: [topMatch],
    isDisambiguationNeeded: false,
    disambiguationOptions: []
  };
}
