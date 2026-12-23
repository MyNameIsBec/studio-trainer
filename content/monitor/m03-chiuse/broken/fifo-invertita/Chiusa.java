import java.util.LinkedList;

public class Chiusa {
    private static class Barca {
        final int id, canale;

        Barca(int id, int canale) {
            this.id = id;
            this.canale = canale;
        }
    }

    private final int capacita;
    private final int[] livelloCanale;
    private int livello;
    private int occupati = 0;
    private final LinkedList<Barca> attesa = new LinkedList<>(); // tutte le barche, in ordine di arrivo

    public Chiusa(int capacita, int[] livelloCanale, int livelloIniziale) {
        this.capacita = capacita;
        this.livelloCanale = livelloCanale.clone();
        this.livello = livelloIniziale;
    }

    private boolean primaDelSuoCanale(Barca io) {
        for (Barca b : attesa) {
            if (b.canale == io.canale) return b == io;
        }
        return false;
    }

    private boolean puoEntrare(Barca io) {
        if (occupati == capacita || !primaDelSuoCanale(io)) return false;
        if (livello == livelloCanale[io.canale]) return true;
        // chiusa vuota al livello sbagliato: lo cambia la barca che attende da più tempo
        return occupati == 0 && attesa.getFirst() == io;
    }

    public synchronized void entra(int canale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, canale); // non rimuovere: serve alla correzione
        Barca io = new Barca(id, canale);
        attesa.addFirst(io); // errore: l'ultima arrivata passa per prima
        while (!puoEntrare(io)) wait();
        attesa.remove(io);
        livello = livelloCanale[canale];
        occupati++;
        Traccia.evento("ENTRA", id, canale, livello); // non rimuovere: serve alla correzione
        notifyAll(); // dallo stesso canale può entrare anche la prossima, se c'è posto
    }

    public synchronized void esci(int canaleDestinazione, int id) {
        occupati--;
        livello = livelloCanale[canaleDestinazione];
        Traccia.evento("ESCE", id, canaleDestinazione, livello); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
