import java.util.LinkedList;

public class Scambio {
    private boolean occupato = false;
    // una coda FIFO per ciascuna delle 8 classi: 0 = SUD-1-A (la più prioritaria) ... 7 = NORD-2-B
    private final LinkedList<Integer>[] code;

    @SuppressWarnings("unchecked")
    public Scambio() {
        code = new LinkedList[8];
        for (int i = 0; i < 8; i++) code[i] = new LinkedList<>();
    }

    /** Le tre regole in ordine: prima la direzione, poi il binario, poi la categoria. */
    private int classe(int direzione, int binario, char categoria) {
        return (binario - 1) * 4 + direzione * 2 + // errore: il binario pesa più della direzione
            (categoria == 'A' ? 0 : 1);
    }

    private boolean ciSonoPiuPrioritari(int classe) {
        for (int i = 0; i < classe; i++) {
            if (!code[i].isEmpty()) return true;
        }
        return false;
    }

    /** direzione: 0 SUD, 1 NORD; binario: 1 o 2; categoria: 'A' resta sul binario, 'B' lo cambia. */
    public synchronized void entra(int direzione, int binario, char categoria, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, direzione, binario, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        int classe = classe(direzione, binario, categoria);
        code[classe].addLast(id);
        while (occupato || ciSonoPiuPrioritari(classe) || code[classe].getFirst() != id) wait();
        code[classe].removeFirst();
        occupato = true;
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        occupato = false;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
