import java.util.PriorityQueue;

/** Variante: chi esce assegna il tratto al prossimo (passaggio diretto); chi attende aspetta solo di essere assegnato. */
public class Scambio {
    private static class Treno implements Comparable<Treno> {
        final int classe;
        final long ticket;
        boolean assegnato = false;

        Treno(int classe, long ticket) {
            this.classe = classe;
            this.ticket = ticket;
        }

        public int compareTo(Treno o) {
            return classe != o.classe ? Integer.compare(classe, o.classe) : Long.compare(ticket, o.ticket);
        }
    }

    private final PriorityQueue<Treno> attesa = new PriorityQueue<>();
    private long prossimoTicket = 0;
    private boolean occupato = false;

    public synchronized void entra(int direzione, int binario, char categoria, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, direzione, binario, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        if (occupato) {
            Treno io = new Treno(direzione * 4 + (binario - 1) * 2 + (categoria == 'A' ? 0 : 1), prossimoTicket++);
            attesa.add(io);
            while (!io.assegnato) wait();
        }
        occupato = true;
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        Treno t = attesa.poll();
        if (t == null) {
            occupato = false;
        } else {
            t.assegnato = true; // il tratto resta occupato: passa a t
            notifyAll();
        }
    }
}
