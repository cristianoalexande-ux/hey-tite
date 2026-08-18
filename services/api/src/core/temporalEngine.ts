import { CoreMemory } from './types.js';
import { normalize } from './entityEngine.js';

export interface ParsedTimeResult {
  iso: string | null;
  recurrence?: 'daily' | 'weekly' | 'monthly' | null;
  formatted?: string;
}

export function parseRelativeDate(text: string): string | null {
  const parsed = parseComprehensiveTime(text);
  return parsed.iso;
}

export function parseComprehensiveTime(text: string): ParsedTimeResult {
  const q = normalize(text);
  const now = new Date();

  let recurrence: 'daily' | 'weekly' | 'monthly' | null = null;
  if (/\b(todo dia|todos os dias|diariamente)\b/.test(q)) {
    recurrence = 'daily';
  } else if (/\b(toda semana|toda segunda|toda terca|toda quarta|toda quinta|toda sexta|semanalmente)\b/.test(q)) {
    recurrence = 'weekly';
  } else if (/\b(todo mes|mensalmente)\b/.test(q)) {
    recurrence = 'monthly';
  }

  // 1. "daqui a X horas / minutos / dias"
  const inHoursMatch = q.match(/\bdaqui\s+a\s+(\d+)\s+(hora|horas|h)\b/);
  if (inHoursMatch) {
    const hrs = parseInt(inHoursMatch[1], 10);
    const target = new Date(now.getTime() + hrs * 60 * 60 * 1000);
    return { iso: target.toISOString(), recurrence };
  }

  const inMinutesMatch = q.match(/\bdaqui\s+a\s+(\d+)\s+(minuto|minutos|min)\b/);
  if (inMinutesMatch) {
    const mins = parseInt(inMinutesMatch[1], 10);
    const target = new Date(now.getTime() + mins * 60 * 1000);
    return { iso: target.toISOString(), recurrence };
  }

  const inDaysMatch = q.match(/\bdaqui\s+a\s+(\d+)\s+(dia|dias)\b/);
  if (inDaysMatch) {
    const days = parseInt(inDaysMatch[1], 10);
    const target = new Date(now);
    target.setDate(target.getDate() + days);
    target.setHours(9, 0, 0, 0);
    return { iso: target.toISOString(), recurrence };
  }

  // 2. "depois de amanhã"
  if (q.includes('depois de amanha')) {
    const target = new Date(now);
    target.setDate(target.getDate() + 2);
    applySpecificTime(target, q);
    return { iso: target.toISOString(), recurrence };
  }

  // 3. "amanhã"
  if (q.includes('amanha')) {
    const target = new Date(now);
    target.setDate(target.getDate() + 1);
    applySpecificTime(target, q);
    return { iso: target.toISOString(), recurrence };
  }

  // 4. "ontem"
  if (q.includes('ontem')) {
    const target = new Date(now);
    target.setDate(target.getDate() - 1);
    return { iso: target.toISOString(), recurrence };
  }

  // 5. "sexta à noite", "segunda de manhã", "quarta à tarde"
  const weekdayMap: Record<string, number> = {
    domingo: 0,
    segunda: 1,
    terca: 2,
    quarta: 3,
    quinta: 4,
    sexta: 5,
    sabado: 6
  };

  for (const [dayName, targetDayNum] of Object.entries(weekdayMap)) {
    if (q.includes(dayName)) {
      const currentDay = now.getDay();
      let diff = targetDayNum - currentDay;
      if (diff <= 0 || q.includes('proxima') || q.includes('proximo')) {
        diff += 7;
      }
      const target = new Date(now);
      target.setDate(target.getDate() + diff);
      applySpecificTime(target, q);
      return { iso: target.toISOString(), recurrence };
    }
  }

  // 6. "semana que vem" ou "próxima semana"
  if (q.includes('semana que vem') || q.includes('proxima semana')) {
    const target = new Date(now);
    target.setDate(target.getDate() + 7);
    applySpecificTime(target, q);
    return { iso: target.toISOString(), recurrence };
  }

  // 7. "hoje" ou hora específica hoje
  const timeMatch = q.match(/\b(?:as|às|a)\s+(\d{1,2})(?::(\d{2})|h(?:oras)?)?\b/i);
  if (timeMatch) {
    const target = new Date(now);
    const hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    target.setHours(hours, minutes, 0, 0);
    // Se o horário já passou hoje, agenda para o dia seguinte se não especificou "hoje"
    if (target.getTime() <= now.getTime() && !q.includes('hoje')) {
      target.setDate(target.getDate() + 1);
    }
    return { iso: target.toISOString(), recurrence };
  }

  if (q.includes('hoje')) {
    const target = new Date(now);
    applySpecificTime(target, q);
    return { iso: target.toISOString(), recurrence };
  }

  return { iso: null, recurrence };
}

function applySpecificTime(target: Date, query: string) {
  const timeMatch = query.match(/\b(?:as|às|a)\s+(\d{1,2})(?::(\d{2})|h(?:oras)?)?\b/i);
  if (timeMatch) {
    const hours = parseInt(timeMatch[1], 10);
    const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    target.setHours(hours, minutes, 0, 0);
    return;
  }

  if (query.includes('de manha') || query.includes('cedo')) {
    target.setHours(8, 30, 0, 0);
  } else if (query.includes('a tarde') || query.includes('à tarde')) {
    target.setHours(14, 0, 0, 0);
  } else if (query.includes('a noite') || query.includes('à noite')) {
    target.setHours(20, 0, 0, 0);
  } else {
    target.setHours(9, 0, 0, 0);
  }
}

export function formatAgeFriendly(updatedAt: string | number): { days: number; text: string; isFresh: boolean } {
  const time = typeof updatedAt === 'string' ? new Date(updatedAt).getTime() : updatedAt;
  const diffMs = Date.now() - time;
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const minutes = Math.floor(diffMs / (1000 * 60));

  if (minutes < 2) {
    return { days: 0, text: 'Você acabou de mudar', isFresh: true };
  }
  if (days === 0) {
    return { days: 0, text: 'Guardado hoje', isFresh: true };
  }
  if (days === 1) {
    return { days: 1, text: 'Você me contou isso ontem', isFresh: false };
  }
  if (days > 15) {
    return { days, text: `Você me contou isso há ${days} dias`, isFresh: false };
  }
  return { days, text: `Há ${days} dias`, isFresh: false };
}

export function getPreviousLocation(memory: CoreMemory): string | null {
  if (memory.previous_locations && memory.previous_locations.length > 0) {
    return memory.previous_locations[memory.previous_locations.length - 1];
  }
  return null;
}
