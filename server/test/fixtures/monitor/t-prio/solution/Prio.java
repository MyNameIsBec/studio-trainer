public class Prio {
    private boolean occupato = false;
    private int urgentiInAttesa = 0;

    public synchronized void richiedi(boolean urgente, int id) throws InterruptedException {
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
        occupato = false;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
