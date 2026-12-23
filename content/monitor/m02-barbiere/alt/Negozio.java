/**
 * Variante senza liste: numeretti progressivi. Il cliente con numeretto n si siede quando è il turno di n e c'è posto;
 * i barbieri chiamano i numeretti in ordine. Il divano è un vettore circolare indicizzato dal numeretto.
 */
public class Negozio {
    private final int posti;
    private final int[] seduto;      // seduto[n % posti] = id del cliente con numeretto n
    private int prossimoNumero = 0;  // da dare a chi arriva
    private int prossimoASedersi = 0;
    private int prossimoATagliare = 0;
    private final boolean[] finito = new boolean[1000];
    private int prossimoAllaCassa = 0, numeroCassa = 0;

    public Negozio(int posti, int barbieri) {
        this.posti = posti;
        this.seduto = new int[posti];
    }

    public synchronized void entra(int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id); // non rimuovere: serve alla correzione
        int n = prossimoNumero++;
        while (n != prossimoASedersi || prossimoASedersi - prossimoATagliare == posti) wait();
        seduto[n % posti] = id;
        prossimoASedersi++;
        Traccia.evento("SIEDE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void attendiTaglio(int id) throws InterruptedException {
        while (!finito[id]) wait();
    }

    public synchronized void paga(int id) throws InterruptedException {
        int n = numeroCassa++;
        while (n != prossimoAllaCassa) wait();
        Traccia.evento("PAGA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void finePagamento(int id) {
        prossimoAllaCassa++;
        Traccia.evento("FINE_PAGA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized int prossimoCliente(int barbiere) throws InterruptedException {
        while (prossimoATagliare == prossimoASedersi) wait();
        int id = seduto[prossimoATagliare % posti];
        prossimoATagliare++;
        Traccia.evento("TAGLIO", id, barbiere); // non rimuovere: serve alla correzione
        notifyAll();
        return id;
    }

    public synchronized void fineTaglio(int barbiere, int id) {
        finito[id] = true;
        Traccia.evento("FINE_TAGLIO", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
