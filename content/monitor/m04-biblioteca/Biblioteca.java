import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

public class Biblioteca {
    private final List<String> titoli; // in ordine alfabetico: già pronto, serve agli eventi
    // TODO: lo stato del monitor (copie disponibili, tavoli e stanze liberi)

    /** copie: per ogni libro, quante copie possiede la biblioteca. */
    public Biblioteca(Map<String, Integer> copie, int tavoli, int stanze) {
        titoli = new ArrayList<>(new TreeSet<>(copie.keySet()));
        // TODO
    }

    /** Indice del libro in ordine alfabetico (serve solo agli eventi). */
    private int indice(String libro) {
        return titoli.indexOf(libro);
    }

    public synchronized boolean prendiLibro(String libro, int id) {
        boolean disponibile = true; // TODO: c'è una copia? (non si attende)
        if (!disponibile) {
            Traccia.evento("NO_LIBRO", id, indice(libro)); // non rimuovere: serve alla correzione
            return false;
        }
        // TODO: aggiorna le copie
        Traccia.evento("LIBRO", id, indice(libro)); // non rimuovere: serve alla correzione
        return true;
    }

    public synchronized void restituisciLibro(String libro, int id) {
        // TODO
        Traccia.evento("RESTITUISCE", id, indice(libro)); // non rimuovere: serve alla correzione
    }

    /** Restituisce true se il cliente ha avuto una stanza, false se ha avuto un tavolo. */
    public synchronized boolean prendiPostazione(int id) throws InterruptedException {
        // TODO: attendi che ci sia una stanza o un tavolo
        boolean stanza = true; // TODO: preferisci la stanza
        if (stanza) {
            Traccia.evento("STANZA", id); // non rimuovere: serve alla correzione
        } else {
            Traccia.evento("TAVOLO", id); // non rimuovere: serve alla correzione
        }
        return stanza;
    }

    public synchronized void liberaPostazione(boolean stanza, int id) {
        // TODO
        Traccia.evento("LIBERA", id, stanza ? 1 : 0); // non rimuovere: serve alla correzione
    }
}
