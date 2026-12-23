/** La versione delle note: chi è in coda compra subito, senza attendere il proprio turno. */
public class Cinema {
    private final int maxCoda;
    private final int[] posti = new int[4];
    private final int[] inCoda = new int[4];

    public Cinema(int postiPerZona, int maxCoda) {
        this.maxCoda = maxCoda;
        for (int z = 0; z < 4; z++) posti[z] = postiPerZona;
    }

    public synchronized boolean entraInCoda(int zona, int id) {
        if (inCoda[zona] >= maxCoda) {
            Traccia.evento("RIFIUTATO", id, zona); // non rimuovere: serve alla correzione
            return false;
        }
        inCoda[zona]++;
        Traccia.evento("CODA", id, zona); // non rimuovere: serve alla correzione
        return true;
    }

    public synchronized int compra(int zona, int quanti, int id) {
        inCoda[zona]--; // errore: nessuna attesa del turno
        int acquistati = Math.min(quanti, posti[zona]);
        posti[zona] -= acquistati;
        Traccia.evento("COMPRA", id, zona, quanti, acquistati); // non rimuovere: serve alla correzione
        notifyAll();
        return acquistati;
    }
}
