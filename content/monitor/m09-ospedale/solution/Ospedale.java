import java.util.LinkedList;
import java.util.TreeSet;

public class Ospedale {
    private static final int URGENTE = 0, PROGRAMMATO = 1, NON_URGENTE = 2;
    private static final int QUOTA = 5;

    private int mediciLiberi;
    private final LinkedList<Integer> urgenti = new LinkedList<>();
    private final TreeSet<Integer> programmati = new TreeSet<>(); // i numeri di chi attende, ordinati
    private final LinkedList<Integer> nonUrgenti = new LinkedList<>();
    private int sorpassi = 0; // pazienti visitati di seguito mentre attendeva qualcuno meno prioritario

    public Ospedale(int medici) {
        mediciLiberi = medici;
    }

    private boolean attende(int tipo) {
        return tipo == URGENTE ? !urgenti.isEmpty() : tipo == PROGRAMMATO ? !programmati.isEmpty() : !nonUrgenti.isEmpty();
    }

    /** Il tipo da servire: il più prioritario tra chi attende o, raggiunta la quota, il meno prioritario. */
    private int prossimoTipo() {
        if (sorpassi < QUOTA) {
            for (int t = URGENTE; t <= NON_URGENTE; t++) if (attende(t)) return t;
        } else {
            for (int t = NON_URGENTE; t >= URGENTE; t--) if (attende(t)) return t;
        }
        return -1;
    }

    /** Chiamato da chi ha appena lasciato la propria coda per farsi visitare. */
    private void inizia(int tipo) {
        mediciLiberi--;
        boolean sorpassa = false;
        for (int t = tipo + 1; t <= NON_URGENTE; t++) sorpassa = sorpassa || attende(t);
        sorpassi = sorpassa ? sorpassi + 1 : 0;
        notifyAll(); // il prossimo può avere un altro medico libero
    }

    public synchronized void visitaUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 0, -1); // non rimuovere: serve alla correzione
        urgenti.addLast(id);
        while (mediciLiberi == 0 || prossimoTipo() != URGENTE || urgenti.getFirst() != id) wait();
        urgenti.removeFirst();
        inizia(URGENTE);
        Traccia.evento("VISITA", id, 0); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaProgrammata(int numero, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 1, numero); // non rimuovere: serve alla correzione
        programmati.add(numero);
        while (mediciLiberi == 0 || prossimoTipo() != PROGRAMMATO || programmati.first() != numero) wait();
        programmati.remove(numero);
        inizia(PROGRAMMATO);
        Traccia.evento("VISITA", id, 1); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaNonUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 2, -1); // non rimuovere: serve alla correzione
        nonUrgenti.addLast(id);
        while (mediciLiberi == 0 || prossimoTipo() != NON_URGENTE || nonUrgenti.getFirst() != id) wait();
        nonUrgenti.removeFirst();
        inizia(NON_URGENTE);
        Traccia.evento("VISITA", id, 2); // non rimuovere: serve alla correzione
    }

    public synchronized void fineVisita(int id) {
        mediciLiberi++;
        Traccia.evento("FINE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
