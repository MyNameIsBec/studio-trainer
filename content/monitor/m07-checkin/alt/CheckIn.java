import java.util.LinkedList;

/** Variante: tre code FIFO e una quota. Dopo 4 passeggeri serviti prima di qualcuno meno prioritario, tocca all'ultima coda non vuota. */
public class CheckIn {
    private int assistiteLibere;
    private int selfDropLibere;
    private static final int QUOTA = 4;

    @SuppressWarnings("unchecked")
    private final LinkedList<Integer>[] code = new LinkedList[3]; // gruppi, grandi, ordinari: ognuna FIFO
    private int sorpassi = 0; // passeggeri serviti di seguito mentre qualcuno meno prioritario attendeva

    public CheckIn(int n) {
        assistiteLibere = n / 2;
        selfDropLibere = n - assistiteLibere;
        for (int i = 0; i < 3; i++) code[i] = new LinkedList<>();
    }

    /** La coda da servire: di norma la più prioritaria non vuota; a quota raggiunta la meno prioritaria. */
    private int prossima() {
        int scelta = -1;
        for (int i = 0; i < 3; i++) {
            if (code[i].isEmpty()) continue;
            if (sorpassi < QUOTA && scelta != -1) break;
            scelta = i;
        }
        return scelta;
    }

    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException {
        int tipo = gruppo ? 0 : grande ? 1 : 2;
        Traccia.evento("RICHIESTA", id, tipo); // non rimuovere: serve alla correzione
        int classe = tipo;
        code[classe].addLast(id);
        while (assistiteLibere == 0 || prossima() != classe || code[classe].getFirst() != id) wait();
        code[classe].removeFirst();
        boolean sorpassa = false;
        for (int i = classe + 1; i < 3; i++) sorpassa |= !code[i].isEmpty();
        sorpassi = sorpassa ? sorpassi + 1 : 0;
        assistiteLibere--;
        Traccia.evento("ASSISTITO", id, tipo); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void richiediSelfDrop(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, 3); // non rimuovere: serve alla correzione
        while (selfDropLibere == 0) wait();
        selfDropLibere--;
        Traccia.evento("SELFDROP", id); // non rimuovere: serve alla correzione
    }

    public synchronized void rilasciaAssistito() {
        assistiteLibere++;
        Traccia.evento("RILASCIO_A", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void rilasciaSelfDrop() {
        selfDropLibere++;
        Traccia.evento("RILASCIO_S", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
