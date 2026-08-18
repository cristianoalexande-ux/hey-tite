import React from 'react';
import { CoreMemory } from '../types';
import { Calendar, Bell, CheckCircle2, Plus, Clock, Trash2 } from 'lucide-react';

interface RemindersPanelProps {
  reminders: CoreMemory[];
  onAddReminder?: (text: string) => Promise<void>;
  onCompleteReminder?: (id: string) => Promise<void>;
}

export const RemindersPanel: React.FC<RemindersPanelProps> = ({
  reminders,
  onAddReminder,
  onCompleteReminder
}) => {
  const [newText, setNewText] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim() || !onAddReminder) return;
    setLoading(true);
    await onAddReminder(newText.trim());
    setNewText('');
    setLoading(false);
  };

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Quick Add Form */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <div className="relative flex-1">
          <Bell className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Ex: Me lembra amanhã às 14h de pagar a conta..."
            className="w-full pl-9 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !newText.trim()}
          className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-medium shadow-sm transition flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar</span>
        </button>
      </form>

      {/* Reminders List */}
      <div className="space-y-2.5 flex-1 overflow-y-auto pr-1">
        {reminders.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-xs sm:text-sm">
            Nenhum lembrete pendente. Diga ao Titi "Me lembra de..." para agendar algo!
          </div>
        ) : (
          reminders.map(r => {
            const dateStr = r.reminder_at
              ? new Date(r.reminder_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
              : 'Sem data específica';

            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-500/40 shadow-sm flex items-start justify-between gap-3 transition group"
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => onCompleteReminder?.(r.id)}
                    className="mt-0.5 text-slate-300 hover:text-emerald-500 dark:text-slate-600 dark:hover:text-emerald-400 transition"
                    title="Concluir lembrete"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                  </button>
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white">
                      {r.content || r.subject || r.title}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-mono">
                      <Clock className="w-3 h-3" />
                      <span>{dateStr}</span>
                    </div>
                  </div>
                </div>

                {onCompleteReminder && (
                  <button
                    onClick={() => onCompleteReminder(r.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition opacity-0 group-hover:opacity-100"
                    title="Excluir lembrete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
