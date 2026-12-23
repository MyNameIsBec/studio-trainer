import java.util.ArrayList;
import java.util.LinkedList;
import java.util.List;

/** Variante: chi rilascia una postazione assistita la assegna subito al prossimo, che attende solo di essere chiamato. */
public class CheckIn {
    private int assistiteLibere;
    private int selfDropLibere;
    private final List<LinkedList<Integer>> code = new ArrayList<>();
    private final List<Integer> chiamati = new ArrayList<>();

    public CheckIn(int n) {
        assistiteLibere = n / 2;
        selfDropLibere = n - assistiteLibere;
        for (int i = 0; i < 3; i++) code.add(new LinkedList<>());
    }

    private void chiama() {
        for (LinkedList<Integer> coda : code) {
            while (assistiteLibere > 0 && !coda.isEmpty()) {
                chiamati.add(coda.removeFirst());
                assistiteLibere--;
            }
        }
        notifyAll();
    }

    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException {
        int tipo = gruppo ? 0 : grande ? 1 : 2;
        Traccia.evento("RICHIESTA", id, tipo); // non rimuovere: serve alla correzione
        code.get(tipo).addLast(id);
        chiama();
        while (!chiamati.contains(id)) wait();
        chiamati.remove(Integer.valueOf(id));
        Traccia.evento("ASSISTITO", id, tipo); // non rimuovere: serve alla correzione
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
        chiama();
    }

    public synchronized void rilasciaSelfDrop() {
        selfDropLibere++;
        Traccia.evento("RILASCIO_S", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
