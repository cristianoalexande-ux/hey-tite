import { CoreMemory } from './types.js';
import { normalize, SYNONYM_MAP } from './entityEngine.js';

export interface GraphNode {
  id: string;
  name: string;
  category: string;
  type: string;
  location?: string | null;
  relations: {
    targetId: string;
    targetName: string;
    relationship: string;
  }[];
}

export interface LifeGraph {
  nodes: GraphNode[];
  edges: { source: string; target: string; label: string }[];
}

export const GRAPH_PRESETS: Record<string, { relatedCategories: string[]; relatedKeywords: string[] }> = {
  carro: {
    relatedCategories: ['chave', 'documento', 'veiculo', 'financeiro'],
    relatedKeywords: ['chave do carro', 'chave reserva', 'crlv', 'ipva', 'seguro', 'apolice', 'carro', 'automovel', 'manual', 'estepe', 'chave de roda']
  },
  veiculo: {
    relatedCategories: ['chave', 'documento', 'veiculo', 'financeiro'],
    relatedKeywords: ['chave do carro', 'chave reserva', 'crlv', 'ipva', 'seguro', 'moto', 'capacete', 'carro']
  },
  casa: {
    relatedCategories: ['chave', 'casa', 'objeto'],
    relatedKeywords: ['chave de casa', 'chave do portao', 'chave da porta', 'caixa de ferramentas', 'quarto', 'sala', 'cozinha']
  },
  pet: {
    relatedCategories: ['pet', 'remedio'],
    relatedKeywords: ['coleira', 'racao', 'rex', 'cachorro', 'gato', 'veterinario', 'vacina', 'medicamento']
  },
  cachorro: {
    relatedCategories: ['pet', 'remedio'],
    relatedKeywords: ['coleira', 'racao', 'rex', 'cachorro', 'guia', 'veterinario', 'vacina']
  },
  gato: {
    relatedCategories: ['pet', 'remedio'],
    relatedKeywords: ['racao', 'gato', 'gatinho', 'areia', 'veterinario']
  },
  documento: {
    relatedCategories: ['documento'],
    relatedKeywords: ['cnh', 'rg', 'cpf', 'passaporte', 'contrato', 'certidao', 'comprovante', 'crlv']
  }
};

export function buildLifeGraph(memories: CoreMemory[]): LifeGraph {
  const nodes: GraphNode[] = [];
  const edges: { source: string; target: string; label: string }[] = [];

  for (const m of memories) {
    const node: GraphNode = {
      id: m.id,
      name: m.subject || m.title,
      category: m.category,
      type: m.type,
      location: m.location,
      relations: []
    };

    // Auto-detect relations
    const subjNorm = normalize(m.subject || m.title);
    for (const other of memories) {
      if (other.id === m.id) continue;
      const otherNorm = normalize(other.subject || other.title);

      // Parent - child relations
      if (subjNorm.includes('carro') && (otherNorm.includes('chave') || otherNorm.includes('crlv') || otherNorm.includes('seguro'))) {
        node.relations.push({
          targetId: other.id,
          targetName: other.subject || other.title,
          relationship: 'pertence ao carro'
        });
        edges.push({ source: m.id, target: other.id, label: 'contém' });
      }

      if (subjNorm.includes('rex') || subjNorm.includes('cachorro')) {
        if (otherNorm.includes('coleira') || otherNorm.includes('racao')) {
          node.relations.push({
            targetId: other.id,
            targetName: other.subject || other.title,
            relationship: 'item do pet'
          });
          edges.push({ source: m.id, target: other.id, label: 'usa' });
        }
      }
    }

    nodes.push(node);
  }

  return { nodes, edges };
}

export function queryGraph(entityOrTopic: string, memories: CoreMemory[]): CoreMemory[] {
  const q = normalize(entityOrTopic);
  const matched = new Set<CoreMemory>();

  // Direct keyword match
  for (const m of memories) {
    const text = normalize(`${m.subject} ${m.title} ${m.content} ${m.category}`);
    if (text.includes(q)) {
      matched.add(m);
    }
  }

  // Check graph preset clusters (e.g. "carro" connects to keys, insurance, docs)
  for (const [clusterKey, preset] of Object.entries(GRAPH_PRESETS)) {
    if (q.includes(clusterKey) || clusterKey.includes(q)) {
      for (const m of memories) {
        const mText = normalize(`${m.subject} ${m.title} ${m.content} ${m.category}`);
        if (preset.relatedCategories.includes(m.category)) {
          for (const kw of preset.relatedKeywords) {
            if (mText.includes(normalize(kw))) {
              matched.add(m);
              break;
            }
          }
        }
      }
    }
  }

  return [...matched];
}
