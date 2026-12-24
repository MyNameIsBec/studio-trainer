import java.util.LinkedList;

/**
 * Variante: tutti passano dalle code e la quota vale davvero. C'è un contatore per tipo di corsia: dopo 3
 * abbonati passati davanti a un occasionale, gli abbonati si fermano appena c'è un posto libero del suo tipo.
 */
public class Piscina {
    private static final int QUOTA = 3;
    private static final int STANDARD = 0, VELOCE = 1;

    private final int M;
    private final int[] posti; // liberi in ogni corsia (codificata)
    private final LinkedList<Integer> abbonati = new LinkedList<>();
    private final LinkedList<Integer> occasionaliStandard = new LinkedList<>();
    private final LinkedList<Integer> occasionaliVeloci = new LinkedList<>();
    private final int[] sorpassi = new int[2]; // per tipo di corsia: abbonati passati davanti agli occasionali in attesa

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

    /** C'è un occasionale con un posto libero, già sorpassato da almeno `quota` abbonati? */
    private boolean occasionalePronto(int quota) {
        return (!occasionaliStandard.isEmpty() && sorpassi[STANDARD] >= quota && libera(STANDARD) != -1)
                || (!occasionaliVeloci.isEmpty() && sorpassi[VELOCE] >= quota && libera(VELOCE) != -1);
    }

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException {
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        int preferito = preferisceVeloce ? VELOCE : STANDARD;
        int corsia;
        if (abbonato) {
            abbonati.addLast(clienteId);
            while (abbonati.getFirst() != clienteId || (libera(STANDARD) == -1 && libera(VELOCE) == -1)
                    || occasionalePronto(QUOTA)) {
                wait();
            }
            abbonati.removeFirst();
            if (!occasionaliStandard.isEmpty()) sorpassi[STANDARD]++;
            if (!occasionaliVeloci.isEmpty()) sorpassi[VELOCE]++;
            corsia = libera(preferito) != -1 ? libera(preferito) : libera(1 - preferito);
        } else {
            LinkedList<Integer> coda = preferisceVeloce ? occasionaliVeloci : occasionaliStandard;
            coda.addLast(clienteId);
            while (coda.getFirst() != clienteId || (libera(STANDARD) == -1 && libera(VELOCE) == -1) || (!abbonati.isEmpty() && sorpassi[preferito] < QUOTA)) wait();
            coda.removeFirst();
            sorpassi[preferito] = 0;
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
