import java.util.LinkedList;

/**
 * Variante: tutti passano dalle code e la quota vale davvero. Dopo 3 abbonati passati davanti a un occasionale, gli
 * abbonati si fermano finché non entra un occasionale che ha un posto libero.
 */
public class Piscina {
    private static final int QUOTA = 3;
    private static final int STANDARD = 0, VELOCE = 1;

    private final int M;
    private final int[] posti; // liberi in ogni corsia (codificata)
    private final LinkedList<Integer> abbonati = new LinkedList<>();
    private final LinkedList<Integer> occasionaliStandard = new LinkedList<>();
    private final LinkedList<Integer> occasionaliVeloci = new LinkedList<>();
    private int sorpassi = 0;

    public Piscina(int M, int N, int C1, int C2) {
        this.M = M;
        posti = new int[M + N];
        for (int c = 0; c < M + N; c++) posti[c] = c < M ? C1 : C2;
    }

    private int libera(int tipo) {
        for (int c = tipo == STANDARD ? 0 : M; c < (tipo == STANDARD ? M : posti.length); c++) {
            if (posti[c] > 0) return c;
        }
        return -1;
    }

    /** C'è un occasionale che potrebbe entrare subito? */
    private boolean occasionalePronto() {
        return (!occasionaliStandard.isEmpty() && libera(STANDARD) != -1) || (!occasionaliVeloci.isEmpty() && libera(VELOCE) != -1);
    }

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException {
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        int preferito = preferisceVeloce ? VELOCE : STANDARD;
        int corsia;
        if (abbonato) {
            abbonati.addLast(clienteId);
            while (abbonati.getFirst() != clienteId || (libera(STANDARD) == -1 && libera(VELOCE) == -1)
                    || (sorpassi >= QUOTA && occasionalePronto())) {
                wait();
            }
            abbonati.removeFirst();
            sorpassi = occasionaliStandard.isEmpty() && occasionaliVeloci.isEmpty() ? 0 : sorpassi + 1;
            corsia = libera(preferito) != -1 ? libera(preferito) : libera(1 - preferito);
        } else {
            LinkedList<Integer> coda = preferisceVeloce ? occasionaliVeloci : occasionaliStandard;
            coda.addLast(clienteId);
            while (coda.getFirst() != clienteId || (libera(STANDARD) == -1 && libera(VELOCE) == -1) || (!abbonati.isEmpty() && sorpassi < QUOTA)) wait();
            coda.removeFirst();
            sorpassi = 0;
            // errore: anche l'occasionale accetta l'altro tipo di corsia
            corsia = libera(preferito) != -1 ? libera(preferito) : libera(1 - preferito);
        }
        posti[corsia]--;
        Traccia.evento("ENTRA", clienteId, corsia); // non rimuovere: serve alla correzione
        notifyAll();
        return corsia;
    }

    public synchronized void esci(int clienteId, int corsiaCodificata) {
        posti[corsiaCodificata]++;
        Traccia.evento("ESCE", clienteId, corsiaCodificata); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
