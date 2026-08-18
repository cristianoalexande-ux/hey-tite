export class AntiRepetitionEngine {
  private recentOpeners: string[] = [];
  private recentPunchlines: string[] = [];
  private recentFullPhrases: string[] = [];

  /**
   * Escolhe uma frase dentre uma lista de variações garantindo que não foi usada recentemente
   */
  pickDistinctPhrase(candidates: string[], category = 'general'): string {
    if (!candidates || candidates.length === 0) return '';
    if (candidates.length === 1) return candidates[0];

    // Filtra opções que foram usadas nos últimos turnos
    const available = candidates.filter(c => !this.recentFullPhrases.includes(c));
    const pool = available.length > 0 ? available : candidates;

    const chosen = pool[Math.floor(Math.random() * pool.length)];

    // Registra nos últimos 8 itens
    this.recentFullPhrases.push(chosen);
    if (this.recentFullPhrases.length > 8) {
      this.recentFullPhrases.shift();
    }

    return chosen;
  }

  /**
   * Registra abertura usada (ex: "Fala", "Boa", "Tá aí")
   */
  registerOpener(opener: string): void {
    this.recentOpeners.push(opener.toLowerCase().trim());
    if (this.recentOpeners.length > 5) {
      this.recentOpeners.shift();
    }
  }

  /**
   * Checa se a abertura foi usada no turno anterior
   */
  isOpenerFresh(opener: string): boolean {
    const clean = opener.toLowerCase().trim();
    return !this.recentOpeners.slice(-2).includes(clean);
  }
}

export const globalAntiRepetitionEngine = new AntiRepetitionEngine();
