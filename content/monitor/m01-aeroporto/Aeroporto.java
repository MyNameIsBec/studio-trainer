public class Aeroporto {
    // TODO: lo stato del monitor (piste libere, posti a terra liberi, chi attende)

    public Aeroporto(int piste, int posti) {
        // TODO
    }

    public synchronized void atterraggio(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_ATT", id); // non rimuovere: serve alla correzione
        // TODO: attendi finché non ci sono sia una pista sia un posto a terra, poi occupali entrambi
        Traccia.evento("ATTERRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void fineAtterraggio() {
        // TODO: libera la pista (il posto a terra resta occupato) e sveglia chi attende
        Traccia.evento("FINE_ATT", -1); // non rimuovere: serve alla correzione
    }

    public synchronized void decollo(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA_DEC", id); // non rimuovere: serve alla correzione
        // TODO: attendi una pista, lasciando la precedenza agli atterraggi che possono procedere
        Traccia.evento("DECOLLA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void fineDecollo() {
        // TODO: libera la pista e sveglia chi attende
        Traccia.evento("FINE_DEC", -1); // non rimuovere: serve alla correzione
    }
}
