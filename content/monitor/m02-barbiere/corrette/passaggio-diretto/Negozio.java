import java.util.*;

/** Chi libera un posto o la cassa li assegna subito al primo in attesa: chi arriva dopo non può prenderli. */
public class Negozio {
    private int postiLiberi;
    private final Deque<Integer> inPiedi = new ArrayDeque<>();
    private final Deque<Integer> divano = new ArrayDeque<>();
    private final Deque<Integer> codaCassa = new ArrayDeque<>();
    private final Set<Integer> postoAssegnato = new HashSet<>();
    private final Set<Integer> tagliati = new HashSet<>();
    private int allaCassa = -1;

    public Negozio(int postiDivano, int barbieri) {
        postiLiberi = postiDivano;
    }

    public synchronized void entra(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id);
        if (postiLiberi > 0) {
            postiLiberi--;
        } else {
            inPiedi.add(id);
            while (!postoAssegnato.contains(id)) wait();
        }
        divano.add(id);
        Traccia.evento("SIEDE", id);
        notifyAll();
    }

    public synchronized void attendiTaglio(int id) throws InterruptedException {
        while (!tagliati.contains(id)) wait();
    }

    public synchronized void paga(int id) throws InterruptedException {
        if (allaCassa == -1) {
            allaCassa = id;
        } else {
            codaCassa.add(id);
            while (allaCassa != id) wait();
        }
        Traccia.evento("PAGA", id);
    }

    public synchronized void finePagamento(int id) {
        allaCassa = codaCassa.isEmpty() ? -1 : codaCassa.remove();
        Traccia.evento("FINE_PAGA", id);
        notifyAll();
    }

    public synchronized int prossimoCliente(int barbiere) throws InterruptedException {
        while (divano.isEmpty()) wait();
        int id = divano.remove();
        Traccia.evento("TAGLIO", id, barbiere);
        if (inPiedi.isEmpty()) postiLiberi++;
        else postoAssegnato.add(inPiedi.remove());
        notifyAll();
        return id;
    }

    public synchronized void fineTaglio(int barbiere, int id) {
        tagliati.add(id);
        Traccia.evento("FINE_TAGLIO", id);
        notifyAll();
    }
}
