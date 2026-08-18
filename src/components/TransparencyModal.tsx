import React from 'react';
import { CoreMemory, UserPreferences } from '../types';
import { ShieldCheck, Trash2, Download, Search, X, CheckCircle, Database } from 'lucide-react';

interface TransparencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  memories: CoreMemory[];
  preferences: UserPreferences;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
}

export const TransparencyModal: React.FC<TransparencyModalProps> = ({
  isOpen,
  onClose,
  memories,
  preferences,
  onDeleteMemory,
  onClearAll
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'all' | 'facts' | 'preferences' | 'reminders'>('all');
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = memories.filter(m => {
    const matchesSearch =
      m.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.location && m.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
      m.content.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (activeTab === 'facts') return m.type !== 'preference' && m.type !== 'reminder';
    if (activeTab === 'preferences') return m.type === 'preference' || m.category === 'preferencia';
    if (activeTab === 'reminders') return m.type === 'reminder' || !!m.reminder_at;
    return true;
  });

  const handleExportJSON = () => {
    const payload = {
      userPreferences: preferences,
      totalMemories: memories.length,
      exportedAt: new Date().toISOString(),
      memories
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hey-titi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    await onDeleteMemory(id);
    setDeletingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">O que o Titi sabe sobre você</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Transparência total, privacidade e controle dos seus dados</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar & Filter Tabs */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:flex-row gap-3 items-center justify-between">
          {/* Tabs */}
          <div className="flex gap-1 p-1 bg-slate-200/60 dark:bg-slate-800 rounded-xl text-xs w-full sm:w-auto">
            {[
              { id: 'all', label: `Todos (${memories.length})` },
              { id: 'facts', label: 'Objetos & Fatos' },
              { id: 'preferences', label: 'Preferências' },
              { id: 'reminders', label: 'Lembretes' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg transition font-medium ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar memórias..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* List of Known Facts */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-xs">
              Nenhuma memória encontrada nesta categoria.
            </div>
          ) : (
            filtered.map(m => (
              <div
                key={m.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800/40 flex items-start justify-between gap-3 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {m.subject || m.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                      {m.category || m.type}
                    </span>
                  </div>

                  {m.location && (
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      Local: {m.location}
                    </div>
                  )}

                  {m.content && m.content !== m.subject && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      "{m.content}"
                    </div>
                  )}

                  {m.previous_locations && m.previous_locations.length > 0 && (
                    <div className="text-[11px] text-slate-400 dark:text-slate-500">
                      Histórico anterior: {m.previous_locations.join(' → ')}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => handleDelete(m.id)}
                  disabled={deletingId === m.id}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  title="Esquecer este item"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Database className="w-3.5 h-3.5 text-emerald-500" />
            <span>{memories.length} memórias ativas armazenadas</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Backup JSON
            </button>

            <button
              onClick={() => {
                if (confirm('Tem certeza que deseja apagar todas as memórias? Esta ação não pode ser desfeita.')) {
                  onClearAll();
                }
              }}
              className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition font-medium"
            >
              Limpar Tudo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
