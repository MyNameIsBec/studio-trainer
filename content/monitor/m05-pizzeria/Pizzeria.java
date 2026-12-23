public class Pizzeria {
    // TODO: lo stato del monitor (ordini, postazioni, forni, pizze pronte)

    public Pizzeria(int forni, int postazioni) {
        // TODO
    }

    // ---- metodi chiamati dal cliente ----

    public synchronized void ordina(int id) {
        // TODO: registra l'ordine
        Traccia.evento("ORDINE", id); // non rimuovere: serve alla correzione
    }

    public synchronized void ritira(int id) throws InterruptedException {
        // TODO: attendi che la pizza id sia sfornata
        Traccia.evento("RITIRATA", id); // non rimuovere: serve alla correzione
    }

    // ---- operatore 1 ----

    public synchronized int stendi() throws InterruptedException {
        int id = 0, p = 0; // TODO: attendi un ordine da preparare e una postazione libera p, poi occupala
        Traccia.evento("STESA", id, p); // non rimuovere: serve alla correzione
        return id;
    }

    // ---- operatore 2 ----

    public synchronized int condisci() throws InterruptedException {
        int id = 0, p = 0; // TODO: attendi una pizza stesa da condire, che si trova nella postazione p
        Traccia.evento("CONDITA", id, p); // non rimuovere: serve alla correzione
        return id;
    }

    public synchronized void inforna(int id) throws InterruptedException {
        int f = 0; // TODO: attendi un forno libero f, occupalo e libera la postazione della pizza
        Traccia.evento("INFORNATA", id, f); // non rimuovere: serve alla correzione
    }

    public synchronized void sforna(int id) {
        int f = 0; // TODO: libera il forno f in cui si trova la pizza e avvisa il cliente
        Traccia.evento("SFORNATA", id, f); // non rimuovere: serve alla correzione
    }
}
