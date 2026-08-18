import React from 'react';
import { CoreMemory } from '../types';
import { Search, Folder, MapPin, Tag, Calendar, Clock, Edit2, Trash2 } from 'lucide-react';

interface WorldExplorerProps {
  memories: CoreMemory[];
  onSelectMemory?: (memory: CoreMemory) => void;
  onDeleteMemory?: (id: string) => void;
}

export const WorldExplorer: React.FC<WorldExplorerProps> = ({
  memories,
  onSelectMemory,
  onDeleteMemory
}) => {
  const [selectedCategory, setSelectedCategory] = React.useState<string>('todos');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const categories = [
    { id: 'todos', label: 'Tudo', count: memories.length },
    { id: 'objeto', label: 'Objetos', count: memories.filter(m => m.category === 'objeto').length },
    { id: 'documento', label: 'Documentos', count: memories.filter(m => m.category === 'documento').length },
    { id: 'carro', label: 'Veículo', count: memories.filter(m => m.category === 'carro' || m.category === 'veiculo').length },
    { id: 'pet', label: 'Pets', count: memories.filter(m => m.category === 'pet').length },
    { id: 'chave', label: 'Chaves', count: memories.filter(m => m.category === 'chave').length },
    { id: 'financeiro', label: 'Cartões/Finanças', count: memories.filter(m => m.category === 'financeiro').length },
    { id: 'ideia', label: 'Ideias/Inbox', count: memories.filter(m => m.type === 'idea' || m.category === 'ideia').length }
  ];

  const filteredMemories = memories.filter(m => {
    const matchesCat = selectedCategory === 'todos' || m.category === selectedCategory || (selectedCategory === 'carro' && m.category === 'veiculo');
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      m.subject.toLowerCase().includes(q) ||
      (m.location && m.location.toLowerCase().includes(q)) ||
      m.content.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Search & Category Pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar em todo o seu mundo..."
            className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map(c => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition flex items-center gap-1.5 ${
                selectedCategory === c.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>{c.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedCategory === c.id ? 'bg-emerald-700' : 'bg-slate-200 dark:bg-slate-700'}`}>
                {c.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Memory Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 overflow-y-auto pr-1">
        {filteredMemories.length === 0 ? (
          <div className="col-span-full text-center py-16 text-slate-400 text-xs sm:text-sm">
            Nenhuma memória encontrada. Fale com o Titi para guardar algo!
          </div>
        ) : (
          filteredMemories.map(m => (
            <div
              key={m.id}
              onClick={() => onSelectMemory?.(m)}
              className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 hover:border-emerald-500/50 dark:hover:border-emerald-500/40 shadow-sm hover:shadow-md transition cursor-pointer flex flex-col justify-between group"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition">
                    {m.subject || m.title}
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                    {m.category || m.type}
                  </span>
                </div>

                {m.location && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{m.location}</span>
                  </div>
                )}

                {m.content && m.content !== m.subject && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {m.content}
                  </p>
                )}
              </div>

              <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(m.updated_at).toLocaleDateString('pt-BR')}</span>
                </div>

                {onDeleteMemory && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Excluir ${m.subject}?`)) onDeleteMemory(m.id);
                    }}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition opacity-0 group-hover:opacity-100"
                    title="Excluir memória"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
