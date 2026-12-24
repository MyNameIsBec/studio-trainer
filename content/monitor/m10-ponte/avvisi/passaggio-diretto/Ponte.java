import java.util.HashSet;
import java.util.LinkedList;
import java.util.Set;

/** Variante: arrivi e uscite assegnano subito i posti sul ponte; il veicolo registra l'ingresso quando si sveglia. */
public class Ponte {
    private final int P;
    @SuppressWarnings("unchecked")
    private final LinkedList<Integer>[][] code = new LinkedList[2][2]; // [senso][0 speciali, 1 normali]
    private final Set<Integer> ammessi = new HashSet<>();
    private int senso = 0, sulPonte = 0, ingressi = 0;

    public Ponte(int P) {
        this.P = P;
        for (int s = 0; s < 2; s++) for (int c = 0; c < 2; c++) code[s][c] = new LinkedList<>();
    }

    /** Il vigile: inverte il senso di marcia. Va chiamato solo a ponte vuoto, per ogni inversione. */
    private void cambiaSenso() {
        senso = 1 - senso;
        ingressi = 0;
        Traccia.evento("CAMBIO", senso); // non rimuovere: serve alla correzione
    }

    private boolean vuota(int s) {
        return code[s][0].isEmpty() && code[s][1].isEmpty();
    }

    private void smista() {
        if (sulPonte == 0 && !vuota(1 - senso) && (vuota(senso) || ingressi >= P)) cambiaSenso();
        while (sulPonte < P && !vuota(senso) && (ingressi < P || vuota(1 - senso))) {
            ammessi.add((code[senso][0].isEmpty() ? code[senso][1] : code[senso][0]).removeFirst());
            sulPonte++;
            ingressi++;
        }
        notifyAll();
    }

    public synchronized void entra(int senso, boolean speciale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, senso, speciale ? 1 : 0); // non rimuovere: serve alla correzione
        code[senso][speciale ? 0 : 1].addLast(id);
        smista();
        while (!ammessi.remove(id)) wait();
        Traccia.evento("ENTRA", id, senso); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int senso, int id) {
        sulPonte--;
        Traccia.evento("ESCE", id, senso); // non rimuovere: serve alla correzione
        smista();
    }
}
