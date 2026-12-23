import java.util.Iterator;
import java.util.LinkedList;

/** Variante: chi esce assegna i posti liberi a chi attende (prima gli abbonati), che entra solo quando si sveglia. */
public class Piscina {
    private static class Richiesta {
        final boolean abbonato, veloce;
        int corsia = -1;

        Richiesta(boolean abbonato, boolean veloce) {
            this.abbonato = abbonato;
            this.veloce = veloce;
        }
    }

    private final int M;
    private final int[] posti;
    private final LinkedList<Richiesta> abbonati = new LinkedList<>(), occasionali = new LinkedList<>();

    public Piscina(int M, int N, int C1, int C2) {
        this.M = M;
        posti = new int[M + N];
        for (int c = 0; c < M + N; c++) posti[c] = c < M ? C1 : C2;
    }

    private int libera(boolean veloce) {
        for (int c = veloce ? M : 0; c < (veloce ? posti.length : M); c++) if (posti[c] > 0) return c;
        return -1;
    }

    private void assegna(LinkedList<Richiesta> coda) {
        for (Iterator<Richiesta> it = coda.iterator(); it.hasNext(); ) {
            Richiesta r = it.next();
            int c = libera(r.veloce);
            if (c == -1 && r.abbonato) c = libera(!r.veloce);
            if (c == -1) continue;
            posti[c]--;
            r.corsia = c;
            it.remove();
        }
    }

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException {
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        Richiesta io = new Richiesta(abbonato, preferisceVeloce);
        (abbonato ? abbonati : occasionali).addLast(io);
        assegna(abbonati);
        assegna(occasionali);
        while (io.corsia == -1) wait();
        Traccia.evento("ENTRA", clienteId, io.corsia); // non rimuovere: serve alla correzione
        return io.corsia;
    }

    public synchronized void esci(int clienteId, int corsiaCodificata) {
        posti[corsiaCodificata]++;
        Traccia.evento("ESCE", clienteId, corsiaCodificata); // non rimuovere: serve alla correzione
        assegna(abbonati);
        assegna(occasionali);
        notifyAll();
    }
}
