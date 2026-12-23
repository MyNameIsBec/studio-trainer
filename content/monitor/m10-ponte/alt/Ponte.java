import java.util.ArrayList;
import java.util.List;

/**
 * Variante: un'unica lista di veicoli in ordine di arrivo e aging. Un normale sorpassato da 4 speciali viene trattato
 * come uno speciale. Il vigile controlla da sé, prima di ogni decisione, se deve invertire il senso.
 */
public class Ponte {
    private static final int K = 4;

    private static class Veicolo {
        final int senso;
        final boolean speciale;
        int sorpassi = 0;

        Veicolo(int senso, boolean speciale) {
            this.senso = senso;
            this.speciale = speciale;
        }
    }

    private final int P;
    private final List<Veicolo> attesa = new ArrayList<>();
    private int senso = 0, sulPonte = 0, delTurno = 0;

    public Ponte(int P) {
        this.P = P;
    }

    /** Il vigile: inverte il senso di marcia. Va chiamato solo a ponte vuoto, per ogni inversione. */
    private void cambiaSenso() {
        senso = 1 - senso;
        delTurno = 0;
        Traccia.evento("CAMBIO", senso); // non rimuovere: serve alla correzione
    }

    private Veicolo prossimo(int s) {
        Veicolo normale = null;
        for (Veicolo v : attesa) {
            if (v.senso != s) continue;
            if (v.speciale || v.sorpassi >= K) return v;
            if (normale == null) normale = v;
        }
        return normale;
    }

    private Veicolo ammesso() {
        boolean altriInAttesa = prossimo(1 - senso) != null;
        if (altriInAttesa && (delTurno >= P || prossimo(senso) == null)) {
            if (sulPonte > 0) return null; // il ponte deve svuotarsi
            cambiaSenso();
            notifyAll();
        }
        return sulPonte < P ? prossimo(senso) : null;
    }

    public synchronized void entra(int senso, boolean speciale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, senso, speciale ? 1 : 0); // non rimuovere: serve alla correzione
        Veicolo io = new Veicolo(senso, speciale);
        attesa.add(io);
        while (ammesso() != io) wait();
        attesa.remove(io);
        for (Veicolo v : attesa) if (v.senso == senso && speciale && !v.speciale) v.sorpassi++;
        sulPonte++;
        delTurno++;
        Traccia.evento("ENTRA", id, senso); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void esci(int senso, int id) {
        sulPonte--;
        Traccia.evento("ESCE", id, senso); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
