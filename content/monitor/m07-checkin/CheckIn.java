public class CheckIn {
    // TODO: lo stato del monitor (postazioni libere dei due tipi, chi attende)

    /** n postazioni: n/2 di check-in assistito, le altre self-drop. */
    public CheckIn(int n) {
        // TODO
    }

    /** Un gruppo resta un gruppo anche se ha bagagli grandi. */
    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException {
        int tipo = gruppo ? 0 : grande ? 1 : 2;
        Traccia.evento("RICHIESTA", id, tipo); // non rimuovere: serve alla correzione
        // TODO: attendi una postazione assistita, rispettando le precedenze
        Traccia.evento("ASSISTITO", id, tipo); // non rimuovere: serve alla correzione
    }

    public synchronized void richiediSelfDrop(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, 3); // non rimuovere: serve alla correzione
        // TODO: attendi una postazione self-drop
        Traccia.evento("SELFDROP", id); // non rimuovere: serve alla correzione
    }

    public synchronized void rilasciaAssistito() {
        // TODO
        Traccia.evento("RILASCIO_A", -1); // non rimuovere: serve alla correzione
    }

    public synchronized void rilasciaSelfDrop() {
        // TODO
        Traccia.evento("RILASCIO_S", -1); // non rimuovere: serve alla correzione
    }
}
