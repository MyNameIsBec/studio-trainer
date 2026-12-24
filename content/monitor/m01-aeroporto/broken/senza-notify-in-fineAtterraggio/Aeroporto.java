public class Aeroporto {
    private int pisteLibere;
    private int postiLiberi;
    private int atterraggiInAttesa = 0;

    public Aeroporto(int piste, int posti) {
        pisteLibere = piste;
        postiLiberi = posti;
    }

    public synchronized void atterraggio(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_ATT", id); // non rimuovere: serve alla correzione
        atterraggiInAttesa++;
        while (pisteLibere == 0 || postiLiberi == 0) wait();
        atterraggiInAttesa--;
        pisteLibere--;
        postiLiberi--;
        Traccia.evento("ATTERRA", id); // non rimuovere: serve alla correzione
        notifyAll(); // un decollo che cedeva il passo a questo atterraggio può avere un'altra pista libera
    }

    public synchronized void fineAtterraggio() {
        pisteLibere++;
        Traccia.evento("FINE_ATT", -1); // non rimuovere: serve alla correzione
        // errore: nessuno sveglia chi attende la pista
    }

    public synchronized void decollo(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_DEC", id); // non rimuovere: serve alla correzione
        // cede il passo agli atterraggi solo se possono davvero procedere (c'è posto a terra)
        while (pisteLibere == 0 || (atterraggiInAttesa > 0 && postiLiberi > 0)) wait();
        pisteLibere--;
        postiLiberi++;
        Traccia.evento("DECOLLA", id); // non rimuovere: serve alla correzione
        notifyAll(); // si è liberato un posto a terra
    }

    public synchronized void fineDecollo() {
        pisteLibere++;
        Traccia.evento("FINE_DEC", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
