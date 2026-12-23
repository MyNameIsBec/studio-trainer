import java.util.HashMap;
import java.util.Map;

/** Variante a numeretti: ogni zona distribuisce numeri progressivi e serve il numero corrente, senza liste. */
public class Cinema {
    private static class Zona {
        int rimasti;
        int prossimoNumero = 0; // da dare a chi si mette in coda
        int daServire = 0;
        final Map<Integer, Integer> numeri = new HashMap<>(); // id → numeretto
    }

    private final int maxCoda;
    private final Zona[] zone = new Zona[4];

    public Cinema(int postiPerZona, int maxCoda) {
        this.maxCoda = maxCoda;
        for (int z = 0; z < zone.length; z++) {
            zone[z] = new Zona();
            zone[z].rimasti = postiPerZona;
        }
    }

    public synchronized boolean entraInCoda(int zona, int id) {
        Zona z = zone[zona];
        if (z.prossimoNumero - z.daServire == maxCoda) {
            Traccia.evento("RIFIUTATO", id, zona); // non rimuovere: serve alla correzione
            return false;
        }
        z.numeri.put(id, z.prossimoNumero++);
        Traccia.evento("CODA", id, zona); // non rimuovere: serve alla correzione
        return true;
    }

    public synchronized int compra(int zona, int quanti, int id) throws InterruptedException {
        Zona z = zone[zona];
        while (z.numeri.get(id) != z.daServire) wait();
        z.daServire++;
        int acquistati = quanti <= z.rimasti ? quanti : z.rimasti;
        z.rimasti -= acquistati;
        Traccia.evento("COMPRA", id, zona, quanti, acquistati); // non rimuovere: serve alla correzione
        notifyAll();
        return acquistati;
    }
}
