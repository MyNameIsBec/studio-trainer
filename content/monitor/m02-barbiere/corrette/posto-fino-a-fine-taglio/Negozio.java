import java.util.HashSet;
import java.util.LinkedList;
import java.util.Set;

public class Negozio {
    private final int posti;
    private final LinkedList<Integer> inPiedi = new LinkedList<>(); // in ordine di arrivo
    private final LinkedList<Integer> divano = new LinkedList<>();  // in ordine di seduta
    private final Set<Integer> tagliFiniti = new HashSet<>();
    private int occupati = 0; // posti presi: si liberano solo a taglio finito
    private boolean cassaOccupata = false;

    public Negozio(int posti, int barbieri) {
        this.posti = posti; // il numero di barbieri è quello dei thread: ognuno taglia a un cliente alla volta
    }

    public synchronized void entra(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id); // non rimuovere: serve alla correzione
        inPiedi.addLast(id);
        while (occupati == posti || inPiedi.getFirst() != id) wait();
        inPiedi.removeFirst();
        divano.addLast(id);
        occupati++;
        Traccia.evento("SIEDE", id); // non rimuovere: serve alla correzione
        notifyAll(); // un barbiere può essere in attesa; il prossimo in piedi può avere posto
    }

    public synchronized void attendiTaglio(int id) throws InterruptedException {
        while (!tagliFiniti.contains(id)) wait();
        tagliFiniti.remove(id);
    }

    public synchronized void paga(int id) throws InterruptedException {
        while (cassaOccupata) wait();
        cassaOccupata = true;
        Traccia.evento("PAGA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void finePagamento(int id) {
        cassaOccupata = false;
        Traccia.evento("FINE_PAGA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized int prossimoCliente(int barbiere) throws InterruptedException {
        while (divano.isEmpty()) wait();
        int id = divano.removeFirst();
        Traccia.evento("TAGLIO", id, barbiere); // non rimuovere: serve alla correzione
        return id;
    }

    public synchronized void fineTaglio(int barbiere, int id) {
        tagliFiniti.add(id);
        occupati--;
        Traccia.evento("FINE_TAGLIO", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
