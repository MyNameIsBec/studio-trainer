import java.util.LinkedList;

public class Cinema {
    private static final int ZONE = 4;

    private final int maxCoda;
    private final int[] rimasti = new int[ZONE];
    private final LinkedList<Integer>[] code;

    @SuppressWarnings("unchecked")
    public Cinema(int postiPerZona, int maxCoda) {
        this.maxCoda = maxCoda;
        code = new LinkedList[ZONE];
        for (int z = 0; z < ZONE; z++) {
            rimasti[z] = postiPerZona;
            code[z] = new LinkedList<>();
        }
    }

    public synchronized boolean entraInCoda(int zona, int id) {
        if (code[zona].size() >= maxCoda - 1) { // errore: rifiuta con un posto ancora libero in coda
            Traccia.evento("RIFIUTATO", id, zona); // non rimuovere: serve alla correzione
            return false;
        }
        code[zona].addLast(id);
        Traccia.evento("CODA", id, zona); // non rimuovere: serve alla correzione
        return true;
    }

    public synchronized int compra(int zona, int quanti, int id) throws InterruptedException {
        while (code[zona].getFirst() != id) wait();
        code[zona].removeFirst();
        int acquistati = Math.min(quanti, rimasti[zona]);
        rimasti[zona] -= acquistati;
        Traccia.evento("COMPRA", id, zona, quanti, acquistati); // non rimuovere: serve alla correzione
        notifyAll(); // tocca al prossimo della coda
        return acquistati;
    }
}
