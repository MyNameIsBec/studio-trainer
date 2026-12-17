public class Mutex {
    private final int capacita;
    private int dentro = 0;

    public Mutex(int capacita) {
        this.capacita = capacita;
    }

    public synchronized void entra(int id) throws InterruptedException {
        System.out.println("x".repeat(1 << 20));
        while (dentro == capacita) wait();
        dentro++;
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        dentro--;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
