import React from 'react';
import { CoreMemory } from '../types';
import { Share2, Network, Link, Box } from 'lucide-react';

interface LifeGraphProps {
  memories: CoreMemory[];
  onSelectNode?: (subject: string) => void;
}

export const LifeGraph: React.FC<LifeGraphProps> = ({ memories, onSelectNode }) => {
  // Group memories by root subjects/entities
  const entitiesMap = new Map<string, CoreMemory[]>();

  for (const m of memories) {
    const root = m.entities?.[0] || m.category || 'Geral';
    const list = entitiesMap.get(root) || [];
    list.push(m);
    entitiesMap.set(root, list);
  }

  const groups = Array.from(entitiesMap.entries());

  return (
    <div className="flex flex-col h-full space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Grafo da Vida</h2>
        </div>
        <span className="text-xs text-slate-400 font-mono">{groups.length} clusters de entidades</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 overflow-y-auto pr-1">
        {groups.length === 0 ? (
          <div className="col-span-full text-center py-16 text-slate-400 text-xs sm:text-sm">
            Nenhuma conexão no grafo ainda. Conforme você conversa, o Titi conecta seus itens automaticamente!
          </div>
        ) : (
          groups.map(([entity, items]) => (
            <div
              key={entity}
              onClick={() => onSelectNode?.(entity)}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/40 shadow-sm transition space-y-3 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Network className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white capitalize">
                    {entity}
                  </h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  {items.length} conexões
                </span>
              </div>

              <div className="space-y-1.5 pl-2 border-l-2 border-slate-100 dark:border-slate-800">
                {items.slice(0, 4).map(item => (
                  <div key={item.id} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <Box className="w-3 h-3 text-slate-400 flex-shrink-0" />
                    <span className="font-medium truncate">{item.subject}</span>
                    {item.location && (
                      <span className="text-[11px] text-slate-400 truncate">({item.location})</span>
                    )}
                  </div>
                ))}
                {items.length > 4 && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 pt-1 font-medium">
                    + {items.length - 4} outros itens conectados
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
