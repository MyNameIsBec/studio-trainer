public class Scambio {
    // TODO: lo stato del monitor (tratto occupato? chi attende, di quale classe e in che ordine?)

    public Scambio() {
        // TODO
    }

    /** direzione: 0 SUD, 1 NORD; binario: 1 o 2; categoria: 'A' resta sul binario, 'B' lo cambia. */
    public synchronized void entra(int direzione, int binario, char categoria, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, direzione, binario, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        // TODO: attendi che il tratto sia libero e che tocchi a questo treno, poi occupa il tratto
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        // TODO: libera il tratto e sveglia chi attende
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
    }
}
