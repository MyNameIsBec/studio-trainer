import java.util.PriorityQueue;

/** Variante: chi finisce la visita assegna il medico al prossimo, che registra la visita solo quando si sveglia. */
public class Ospedale {
    private static class Paziente {
        final int tipo, chiave;
        boolean chiamato = false;

        Paziente(int tipo, int chiave) {
            this.tipo = tipo;
            this.chiave = chiave; // numero riservato o ordine di arrivo
        }
    }

    private int mediciLiberi;
    private int arrivi = 0;
    private final PriorityQueue<Paziente> sala = new PriorityQueue<>(
        (a, b) -> a.tipo != b.tipo ? Integer.compare(a.tipo, b.tipo) : Integer.compare(a.chiave, b.chiave));

    public Ospedale(int medici) {
        mediciLiberi = medici;
    }

    private void chiama() {
        while (mediciLiberi > 0 && !sala.isEmpty()) {
            sala.poll().chiamato = true;
            mediciLiberi--;
        }
        notifyAll();
    }

    private void attendiVisita(Paziente io) throws InterruptedException {
        sala.add(io);
        chiama();
        while (!io.chiamato) wait();
    }

    public synchronized void visitaUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 0, -1); // non rimuovere: serve alla correzione
        attendiVisita(new Paziente(0, arrivi++));
        Traccia.evento("VISITA", id, 0); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaProgrammata(int numero, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 1, numero); // non rimuovere: serve alla correzione
        attendiVisita(new Paziente(1, numero));
        Traccia.evento("VISITA", id, 1); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaNonUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 2, -1); // non rimuovere: serve alla correzione
        attendiVisita(new Paziente(2, arrivi++));
        Traccia.evento("VISITA", id, 2); // non rimuovere: serve alla correzione
    }

    public synchronized void fineVisita(int id) {
        mediciLiberi++;
        Traccia.evento("FINE", id); // non rimuovere: serve alla correzione
        chiama();
    }
}
