import java.util.LinkedList;

public class CheckIn {
    private int assistiteLibere;
    private int selfDropLibere;
    @SuppressWarnings("unchecked")
    private final LinkedList<Integer>[] code = new LinkedList[3]; // gruppi, grandi, ordinari: ognuna FIFO

    public CheckIn(int n) {
        assistiteLibere = n / 2;
        selfDropLibere = n - assistiteLibere;
        for (int i = 0; i < 3; i++) code[i] = new LinkedList<>();
    }

    /** La coda da servire: la prima non vuota. */
    private int prossima() {
        for (int i = 0; i < 3; i++) {
            if (!code[i].isEmpty()) return i;
        }
        return -1;
    }

    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException {
        int tipo = gruppo ? 0 : grande ? 1 : 2;
        Traccia.evento("RICHIESTA", id, tipo); // non rimuovere: serve alla correzione
        int classe = gruppo ? 0 : 1; // errore: i bagagli grandi sono in coda con gli ordinari
        code[classe].addLast(id);
        while (assistiteLibere == 0 || prossima() != classe || code[classe].getFirst() != id) wait();
        code[classe].removeFirst();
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
