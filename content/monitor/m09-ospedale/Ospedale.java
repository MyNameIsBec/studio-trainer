public class Ospedale {
    // TODO: lo stato del monitor (medici liberi, chi attende per ciascun tipo)

    public Ospedale(int medici) {
        // TODO
    }

    public synchronized void visitaUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 0, -1); // non rimuovere: serve alla correzione
        // TODO: attendi un medico (FIFO tra gli urgenti)
        Traccia.evento("VISITA", id, 0); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaProgrammata(int numero, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 1, numero); // non rimuovere: serve alla correzione
        // TODO: attendi un medico (prima il numero più basso tra i programmati presenti)
        Traccia.evento("VISITA", id, 1); // non rimuovere: serve alla correzione
    }

    public synchronized void visitaNonUrgente(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, 2, -1); // non rimuovere: serve alla correzione
        // TODO: attendi un medico (FIFO tra i non urgenti)
        Traccia.evento("VISITA", id, 2); // non rimuovere: serve alla correzione
    }

    public synchronized void fineVisita(int id) {
        // TODO: libera il medico e sveglia chi attende
        Traccia.evento("FINE", id); // non rimuovere: serve alla correzione
    }
}
