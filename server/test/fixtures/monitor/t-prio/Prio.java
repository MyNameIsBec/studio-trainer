public class Prio {
    public synchronized void richiedi(boolean urgente, int id) throws InterruptedException {
        // TODO: attendi finché lo sportello è occupato (i normali anche finché un urgente attende)
        Traccia.evento("ENTRA", id, urgente ? 1 : 0); // non rimuovere: serve alla correzione
    }

    public synchronized void rilascia(int id) {
        // TODO
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
    }
}
