/** La versione delle note: il livello cambia solo quando una barca esce. */
public class Chiusa {
    private final int capacita;
    private final int[] livelloCanale;
    private int livello;
    private int occupati = 0;

    public Chiusa(int capacita, int[] livelloCanale, int livelloIniziale) {
        this.capacita = capacita;
        this.livelloCanale = livelloCanale;
        this.livello = livelloIniziale;
    }

    public synchronized void entra(int canale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, canale); // non rimuovere: serve alla correzione
        // errore: a chiusa vuota e livello diverso da quello di tutti i canali in attesa nessuno può più entrare
        while (livello != livelloCanale[canale] || occupati == capacita) wait();
        occupati++;
        Traccia.evento("ENTRA", id, canale, livello); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int canaleDestinazione, int id) {
        occupati--;
        livello = livelloCanale[canaleDestinazione];
        Traccia.evento("ESCE", id, canaleDestinazione, livello); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
