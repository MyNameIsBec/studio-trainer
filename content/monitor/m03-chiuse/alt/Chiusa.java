import java.util.ArrayList;
import java.util.List;
import java.util.LinkedList;

/**
 * Variante: una coda di numeretti per canale. Il livello non lo cambia chi entra: lo regola la chiusa stessa, quando è
 * vuota, ogni volta che una barca arriva o esce e nessuno in attesa ha il livello giusto.
 */
public class Chiusa {
    private final int capacita;
    private final int[] livelloCanale;
    private final List<LinkedList<Integer>> code = new ArrayList<>();
    private int livello, dentro = 0, numeretto = 0;

    public Chiusa(int capacita, int[] livelloCanale, int livelloIniziale) {
        this.capacita = capacita;
        this.livelloCanale = livelloCanale;
        livello = livelloIniziale;
        for (int i = 0; i < livelloCanale.length; i++) code.add(new LinkedList<>());
    }

    private void regolaLivello() {
        if (dentro > 0) return;
        int scelto = -1;
        for (int c = 0; c < code.size(); c++) {
            if (code.get(c).isEmpty()) continue;
            if (livelloCanale[c] == livello) return; // qualcuno può già entrare
            if (scelto == -1 || code.get(c).getFirst() < code.get(scelto).getFirst()) scelto = c;
        }
        if (scelto != -1) livello = livelloCanale[scelto];
    }

    public synchronized void entra(int canale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, canale); // non rimuovere: serve alla correzione
        int mio = numeretto++;
        LinkedList<Integer> coda = code.get(canale);
        coda.addLast(mio);
        regolaLivello();
        while (livello != livelloCanale[canale] || dentro == capacita || coda.getFirst() != mio) wait();
        coda.removeFirst();
        dentro++;
        Traccia.evento("ENTRA", id, canale, livello); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void esci(int canaleDestinazione, int id) {
        dentro--;
        livello = livelloCanale[canaleDestinazione];
        Traccia.evento("ESCE", id, canaleDestinazione, livello); // non rimuovere: serve alla correzione
        regolaLivello();
        notifyAll();
    }
}
