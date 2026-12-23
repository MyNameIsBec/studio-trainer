import java.util.ArrayDeque;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Map;

/** Variante: ogni pizza è un oggetto con uno stato e una posizione; postazioni e forni liberi stanno in due pile di indici. */
public class Pizzeria {
    private enum Stato { ORDINATA, STESA, CONDITA, IN_FORNO, PRONTA }

    private static class Pizza {
        Stato stato = Stato.ORDINATA;
        int posto = -1; // indice della postazione o del forno
    }

    private final Map<Integer, Pizza> pizze = new LinkedHashMap<>(); // in ordine di ordinazione
    private final Deque<Integer> postazioniLibere = new ArrayDeque<>();
    private final Deque<Integer> forniLiberi = new ArrayDeque<>();

    public Pizzeria(int forni, int postazioni) {
        for (int i = 0; i < forni; i++) forniLiberi.push(i);
        for (int i = 0; i < postazioni; i++) postazioniLibere.push(i);
    }

    /** La prima pizza ordinata che si trova nello stato s, o -1. */
    private int prima(Stato s) {
        for (Map.Entry<Integer, Pizza> e : pizze.entrySet()) {
            if (e.getValue().stato == s) return e.getKey();
        }
        return -1;
    }

    public synchronized void ordina(int id) {
        pizze.put(id, new Pizza());
        Traccia.evento("ORDINE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void ritira(int id) throws InterruptedException {
        while (pizze.get(id).stato != Stato.PRONTA) wait();
        pizze.remove(id);
        Traccia.evento("RITIRATA", id); // non rimuovere: serve alla correzione
    }

    public synchronized int stendi() throws InterruptedException {
        while (prima(Stato.ORDINATA) == -1 || postazioniLibere.isEmpty()) wait();
        int id = prima(Stato.ORDINATA);
        Pizza z = pizze.get(id);
        z.stato = Stato.STESA;
        z.posto = postazioniLibere.pop();
        Traccia.evento("STESA", id, z.posto); // non rimuovere: serve alla correzione
        notifyAll();
        return id;
    }

    public synchronized int condisci() throws InterruptedException {
        while (prima(Stato.STESA) == -1) wait();
        int id = prima(Stato.STESA);
        Pizza z = pizze.get(id);
        z.stato = Stato.CONDITA;
        Traccia.evento("CONDITA", id, z.posto); // non rimuovere: serve alla correzione
        return id;
    }

    public synchronized void inforna(int id) throws InterruptedException {
        while (forniLiberi.isEmpty()) wait();
        Pizza z = pizze.get(id);
        postazioniLibere.push(z.posto);
        z.stato = Stato.IN_FORNO;
        z.posto = forniLiberi.pop();
        Traccia.evento("INFORNATA", id, z.posto); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void sforna(int id) {
        Pizza z = pizze.get(id);
        z.stato = Stato.PRONTA;
        forniLiberi.push(z.posto);
        Traccia.evento("SFORNATA", id, z.posto); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
