public class Chiusa {
    private int livello; // livello attuale dell'acqua nella chiusa
    // TODO: il resto dello stato (barche dentro, chi attende e in che ordine)

    /** livelloCanale[c] è il livello dell'acqua del canale c. */
    public Chiusa(int capacita, int[] livelloCanale, int livelloIniziale) {
        livello = livelloIniziale;
        // TODO
    }

    public synchronized void entra(int canale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, canale); // non rimuovere: serve alla correzione
        // TODO: attendi posto, turno e livello giusto; a chiusa vuota il livello può essere cambiato
        Traccia.evento("ENTRA", id, canale, livello); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int canaleDestinazione, int id) {
        // TODO: la barca esce, il livello diventa quello del canale di destinazione
        Traccia.evento("ESCE", id, canaleDestinazione, livello); // non rimuovere: serve alla correzione
    }
}
