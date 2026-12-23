import java.util.LinkedList;

/** Variante: due code FIFO e una quota. Dopo 3 atterraggi consecutivi, se un aereo attende di decollare, tocca a lui. */
public class Aeroporto {
    private static final int MAX_ATTERRAGGI_CONSECUTIVI = 3;

    private final LinkedList<Integer> codaAtterraggi = new LinkedList<>();
    private final LinkedList<Integer> codaDecolli = new LinkedList<>();
    private int pisteLibere;
    private int postiLiberi;
    private int consecutivi = 0;

    public Aeroporto(int piste, int posti) {
        pisteLibere = piste;
        postiLiberi = posti;
    }

    private boolean toccaAiDecolli() {
        if (codaDecolli.isEmpty()) return false;
        return codaAtterraggi.isEmpty() || postiLiberi == 0 || consecutivi >= MAX_ATTERRAGGI_CONSECUTIVI;
    }

    public synchronized void atterraggio(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_ATT", id); // non rimuovere: serve alla correzione
        codaAtterraggi.addLast(id);
        while (pisteLibere == 0 || postiLiberi == 0 || toccaAiDecolli() || codaAtterraggi.getFirst() != id) wait();
        codaAtterraggi.removeFirst();
        consecutivi++;
        pisteLibere--;
        postiLiberi--;
        Traccia.evento("ATTERRA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void fineAtterraggio() {
        pisteLibere++;
        Traccia.evento("FINE_ATT", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void decollo(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_DEC", id); // non rimuovere: serve alla correzione
        codaDecolli.addLast(id);
        while (pisteLibere == 0 || !toccaAiDecolli() || codaDecolli.getFirst() != id) wait();
        codaDecolli.removeFirst();
        consecutivi = 0;
        pisteLibere--;
        postiLiberi++;
        Traccia.evento("DECOLLA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void fineDecollo() {
        pisteLibere++;
        Traccia.evento("FINE_DEC", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
