import java.util.ArrayList;
import java.util.List;

/**
 * Variante: una sola lista di pazienti e aging per tipo. Ogni 3 visite in cui un tipo viene lasciato in attesa, quel
 * tipo sale di un livello di priorità; dentro il tipo l'ordine (arrivo o numero) non cambia mai.
 */
public class Ospedale {
    private static final int K = 3;

    private static class Paziente {
        final int tipo, numero;

        Paziente(int tipo, int numero) {
            this.tipo = tipo;
            this.numero = numero;
        }
    }

    private int mediciLiberi;
    private final List<Paziente> sala = new ArrayList<>(); // in ordine di arrivo
    private final int[] attese = new int[3];               // visite passate davanti a ciascun tipo in attesa

    public Ospedale(int medici) {
        mediciLiberi = medici;
    }

    private int livello(Paziente p) {
        return p.tipo - attese[p.tipo] / K;
    }

    private Paziente prossimo() {
        Paziente scelto = null;
        for (Paziente p : sala) {
            if (scelto == null || livello(p) < livello(scelto) || (livello(p) == livello(scelto) && p.tipo < scelto.tipo)
                    || (p.tipo == 1 && scelto.tipo == 1 && p.numero < scelto.numero)) {
                scelto = p;
            }
        }
        return scelto;
    }

    private void attendiVisita(int tipo, int numero) throws InterruptedException {
        Paziente io = new Paziente(tipo, numero);
        sala.add(io);
        while (mediciLiberi == 0 || prossimo() != io) wait();
        sala.remove(io);
        mediciLiberi--;
        boolean[] presente = new boolean[3];
        for (Paziente p : sala) presente[p.tipo] = true;
        for (int t = 0; t < 3; t++) attese[t] = presente[t] && t != tipo ? attese[t] + 1 : 0;
        notifyAll();
    }

    public synchronized void visitaUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 0, -1); // non rimuovere: serve alla correzione
        attendiVisita(0, -1);
        Traccia.evento("VISITA", id, 0); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaProgrammata(int numero, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 1, numero); // non rimuovere: serve alla correzione
        attendiVisita(1, numero);
        Traccia.evento("VISITA", id, 1); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaNonUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 2, -1); // non rimuovere: serve alla correzione
        attendiVisita(2, -1);
        Traccia.evento("VISITA", id, 2); // non rimuovere: serve alla correzione
    }

    public synchronized void fineVisita(int id) {
        mediciLiberi++;
        Traccia.evento("FINE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
