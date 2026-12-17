public class Mutex {
    private final int capacita;

    public Mutex(int capacita) {
        this.capacita = capacita;
    }

    public synchronized void entra(int id) throws InterruptedException {
        // TODO: attendi finché la sala è piena
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        // TODO
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
    }
}
