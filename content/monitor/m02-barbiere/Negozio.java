public class Negozio {
    // TODO: lo stato del monitor (chi è in piedi, chi è sul divano, tagli finiti, cassa)

    public Negozio(int posti, int barbieri) {
        // TODO
    }

    // ---- metodi chiamati dal cliente ----

    public synchronized void entra(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id); // non rimuovere: serve alla correzione
        // TODO: attendi un posto sul divano, in ordine di arrivo
        Traccia.evento("SIEDE", id); // non rimuovere: serve alla correzione
    }

    public synchronized void attendiTaglio(int id) throws InterruptedException {
        // TODO: attendi che un barbiere abbia finito il taglio di questo cliente
    }

    public synchronized void paga(int id) throws InterruptedException {
        // TODO: attendi la cassa libera, poi occupala
        Traccia.evento("PAGA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void finePagamento(int id) {
        // TODO: libera la cassa
        Traccia.evento("FINE_PAGA", id); // non rimuovere: serve alla correzione
    }

    // ---- metodi chiamati dal barbiere ----

    public synchronized int prossimoCliente(int barbiere) throws InterruptedException {
        int id = 0; // TODO: attendi che ci sia qualcuno sul divano e chiama chi è seduto da più tempo
        Traccia.evento("TAGLIO", id, barbiere); // non rimuovere: serve alla correzione
        return id;
    }

    public synchronized void fineTaglio(int barbiere, int id) {
        // TODO: avvisa il cliente che il suo taglio è finito
        Traccia.evento("FINE_TAGLIO", id); // non rimuovere: serve alla correzione
    }
}
