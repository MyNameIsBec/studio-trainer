import java.util.HashSet;
import java.util.LinkedList;
import java.util.Set;

public class Pizzeria {
    // una casella per postazione e per forno: 0 = libera, altrimenti l'id della pizza che contiene
    private final int[] postazioni;
    private final int[] forni;
    private final LinkedList<Integer> daStendere = new LinkedList<>();
    private final LinkedList<Integer> daCondire = new LinkedList<>();
    private final Set<Integer> sfornate = new HashSet<>();

    public Pizzeria(int forni, int postazioni) {
        this.forni = new int[forni];
        this.postazioni = new int[postazioni];
    }

    /** Indice della casella che contiene valore, o -1. */
    private static int cerca(int[] caselle, int valore) {
        for (int i = 0; i < caselle.length; i++) {
            if (caselle[i] == valore) return i;
        }
        return -1;
    }

    public synchronized void ordina(int id) {
        daStendere.addLast(id);
        Traccia.evento("ORDINE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void ritira(int id) throws InterruptedException {
        while (!sfornate.contains(id)) wait();
        sfornate.remove(id);
        Traccia.evento("RITIRATA", id); // non rimuovere: serve alla correzione
    }

    public synchronized int stendi() throws InterruptedException {
        while (daStendere.isEmpty() || cerca(postazioni, 0) == -1) wait();
        int id = daStendere.removeFirst(), p = cerca(postazioni, 0);
        postazioni[p] = id;
        daCondire.addLast(id);
        Traccia.evento("STESA", id, p); // non rimuovere: serve alla correzione
        notifyAll();
        return id;
    }

    public synchronized int condisci() throws InterruptedException {
        // errore: non attende una pizza stesa
        int id = daCondire.isEmpty() ? 99 : daCondire.removeFirst(), p = Math.max(0, cerca(postazioni, id));
        Traccia.evento("CONDITA", id, p); // non rimuovere: serve alla correzione
        return id; // la pizza resta nella postazione finché non è in forno
    }

    public synchronized void inforna(int id) throws InterruptedException {
        while (cerca(forni, 0) == -1) wait();
        int f = cerca(forni, 0);
        forni[f] = id;
        if (cerca(postazioni, id) != -1) postazioni[cerca(postazioni, id)] = 0;
        Traccia.evento("INFORNATA", id, f); // non rimuovere: serve alla correzione
        notifyAll(); // si è liberata una postazione
    }

    public synchronized void sforna(int id) {
        int f = cerca(forni, id);
        forni[f] = 0;
        sfornate.add(id);
        Traccia.evento("SFORNATA", id, f); // non rimuovere: serve alla correzione
        notifyAll(); // il cliente attende la pizza, qualcuno può attendere il forno
    }
}
