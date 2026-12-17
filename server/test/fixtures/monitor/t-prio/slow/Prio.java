/** Soluzione corretta su una "macchina lenta": 50 ms di lavoro dentro ogni metodo synchronized. */
public class Prio {
    private boolean occupato = false;
    private int urgentiInAttesa = 0;

    public synchronized void richiedi(boolean urgente, int id) throws InterruptedException {
        Thread.sleep(50);
        if (urgente) {
            urgentiInAttesa++;
            try {
                while (occupato) wait();
            } finally {
                urgentiInAttesa--;
            }
        } else {
            while (occupato || urgentiInAttesa > 0) wait();
        }
        occupato = true;
        Traccia.evento("ENTRA", id, urgente ? 1 : 0); // non rimuovere: serve alla correzione
    }

    public synchronized void rilascia(int id) {
        try {
            Thread.sleep(50);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        occupato = false;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
