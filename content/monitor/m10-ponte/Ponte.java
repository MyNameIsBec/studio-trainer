public class Ponte {
    private int senso = 0; // senso di marcia attuale: 0 o 1
    // TODO: il resto dello stato (veicoli sul ponte, chi attende in ogni senso, ingressi del turno)

    public Ponte(int P) {
        // TODO
    }

    /** Il vigile: inverte il senso di marcia. Va chiamato solo a ponte vuoto, per ogni inversione. */
    private void cambiaSenso() {
        senso = 1 - senso;
        // TODO: inizia un nuovo turno
        Traccia.evento("CAMBIO", senso); // non rimuovere: serve alla correzione
    }

    public synchronized void entra(int senso, boolean speciale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, senso, speciale ? 1 : 0); // non rimuovere: serve alla correzione
        // TODO: se serve fai cambiare il senso al vigile, poi attendi il turno e sali sul ponte
        Traccia.evento("ENTRA", id, senso); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int senso, int id) {
        // TODO: lascia il ponte
        Traccia.evento("ESCE", id, senso); // non rimuovere: serve alla correzione
        // TODO: se serve fai cambiare il senso al vigile; sveglia chi attende
    }
}
