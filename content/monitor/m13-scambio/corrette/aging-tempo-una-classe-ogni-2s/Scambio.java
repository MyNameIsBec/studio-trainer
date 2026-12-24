import java.util.ArrayList;
import java.util.List;

public class Scambio {
    private static final int K = 4; private static final long SOGLIA=2_000_000_000L; // aging: ogni K sorpassi un treno in attesa sale di una classe

    private static class Treno {
        final int classe; // 0 = SUD-1-A (la più prioritaria) ... 7 = NORD-2-B
        int sorpassi = 0; final long t0=System.nanoTime();

        Treno(int classe) {
            this.classe = classe;
        }

        int priorita() {
            return Math.max(0, classe - (int)((System.nanoTime()-t0)/SOGLIA)); // più bassa = più urgente
        }
    }

    private final List<Treno> inAttesa = new ArrayList<>(); // in ordine d'arrivo
    private boolean occupato = false;

    public Scambio() {
    }

    /** Il più prioritario; a parità di priorità il primo arrivato. */
    private Treno prossimo() {
        Treno migliore = null;
        for (Treno t : inAttesa) {
            if (migliore == null || t.priorita() < migliore.priorita()) migliore = t;
        }
        return migliore;
    }

    public synchronized void entra(int direzione, int binario, char categoria, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, direzione, binario, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        // le tre regole in ordine: prima la direzione, poi il binario, poi la categoria
        Treno io = new Treno(direzione * 4 + (binario - 1) * 2 + (categoria == 'A' ? 0 : 1));
        inAttesa.add(io);
        while (occupato || prossimo() != io) wait(200);
        inAttesa.remove(io);
        for (Treno t : inAttesa) t.sorpassi++;
        occupato = true;
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        occupato = false;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
