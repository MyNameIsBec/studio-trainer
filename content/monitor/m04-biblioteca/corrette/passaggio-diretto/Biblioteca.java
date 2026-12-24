import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** Variante: chi libera assegna la postazione al primo in coda, che registra l'evento solo quando si sveglia. */
public class Biblioteca {
    private final List<String> titoli;
    private final Map<String, Integer> disponibili;
    private int tavoliLiberi, stanzeLibere;
    private final LinkedList<Integer> coda = new LinkedList<>();
    private final Map<Integer, Boolean> assegnate = new HashMap<>(); // id → stanza?

    public Biblioteca(Map<String, Integer> copie, int tavoli, int stanze) {
        titoli = new ArrayList<>(new TreeSet<>(copie.keySet()));
        disponibili = new HashMap<>(copie);
        tavoliLiberi = tavoli;
        stanzeLibere = stanze;
    }

    /** Indice del libro in ordine alfabetico (serve solo agli eventi). */
    private int indice(String libro) {
        return titoli.indexOf(libro);
    }

    public synchronized boolean prendiLibro(String libro, int id) {
        int n = disponibili.getOrDefault(libro, 0);
        if (n == 0) {
            Traccia.evento("NO_LIBRO", id, indice(libro)); // non rimuovere: serve alla correzione
            return false;
        }
        disponibili.put(libro, n - 1);
        Traccia.evento("LIBRO", id, indice(libro)); // non rimuovere: serve alla correzione
        return true;
    }

    public synchronized void restituisciLibro(String libro, int id) {
        disponibili.put(libro, disponibili.get(libro) + 1);
        Traccia.evento("RESTITUISCE", id, indice(libro)); // non rimuovere: serve alla correzione
    }

    public synchronized boolean prendiPostazione(int id) throws InterruptedException {
        coda.addLast(id);
        assegna();
        while (!assegnate.containsKey(id)) wait();
        boolean stanza = assegnate.remove(id);
        if (stanza) {
            Traccia.evento("STANZA", id); // non rimuovere: serve alla correzione
        } else {
            Traccia.evento("TAVOLO", id); // non rimuovere: serve alla correzione
        }
        return stanza;
    }

    public synchronized void liberaPostazione(boolean stanza, int id) {
        if (stanza) stanzeLibere++;
        else tavoliLiberi++;
        Traccia.evento("LIBERA", id, stanza ? 1 : 0); // non rimuovere: serve alla correzione
        assegna();
    }

    private void assegna() {
        while (!coda.isEmpty() && stanzeLibere + tavoliLiberi > 0) {
            boolean stanza = stanzeLibere > 0;
            if (stanza) stanzeLibere--;
            else tavoliLiberi--;
            assegnate.put(coda.removeFirst(), stanza);
        }
        notifyAll();
    }
}
