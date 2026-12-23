public class AutonoleggioRiconsegna {
    // TODO: lo stato del monitor (sportelli e veicoli liberi, liste di attesa)

    /** mA veicoli di categoria A (fino a 6 passeggeri) e mB di categoria B (fino a 4). */
    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) {
        // TODO
    }

    /** Ritorna 'A' o 'B' quando il cliente ha sia lo sportello sia il veicolo. */
    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        char categoria = 'B'; // TODO: attendi il tuo turno, poi scegli la categoria
        Traccia.evento("NOLEGGIO", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        return categoria;
    }

    public synchronized void lasciaSportello(int id) {
        // TODO: lo sportello torna libero
        Traccia.evento("LASCIA", id); // non rimuovere: serve alla correzione
    }

    /** Riconsegna del veicolo: serve uno sportello, che si prende e si lascia dentro questo metodo. */
    public synchronized void riconsegna(int id, char categoria) throws InterruptedException {
        Traccia.evento("RICHIESTA_RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        // TODO: attendi uno sportello, con precedenza su chi deve noleggiare
        // TODO: il veicolo torna disponibile e lo sportello è di nuovo libero
        Traccia.evento("RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
    }
}
