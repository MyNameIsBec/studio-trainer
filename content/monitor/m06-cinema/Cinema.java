public class Cinema {
    private static final int ZONE = 4; // numerate da 0 a 3
    // TODO: lo stato del monitor (per ogni zona: posti rimasti e chi è in coda)

    public Cinema(int postiPerZona, int maxCoda) {
        // TODO
    }

    /** false se la coda della zona è piena: il cliente va via. */
    public synchronized boolean entraInCoda(int zona, int id) {
        boolean piena = false; // TODO: la coda ha già maxCoda clienti? (non si attende)
        if (piena) {
            Traccia.evento("RIFIUTATO", id, zona); // non rimuovere: serve alla correzione
            return false;
        }
        // TODO: mettiti in coda
        Traccia.evento("CODA", id, zona); // non rimuovere: serve alla correzione
        return true;
    }

    /** Chiamato da chi è in coda; restituisce il numero di biglietti acquistati. */
    public synchronized int compra(int zona, int quanti, int id) throws InterruptedException {
        // TODO: attendi il tuo turno nella coda della zona
        int acquistati = quanti; // TODO: non più dei posti rimasti
        // TODO: aggiorna posti e coda, sveglia chi attende
        Traccia.evento("COMPRA", id, zona, quanti, acquistati); // non rimuovere: serve alla correzione
        return acquistati;
    }
}
