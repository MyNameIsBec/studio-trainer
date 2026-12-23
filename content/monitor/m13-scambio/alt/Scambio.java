import java.util.LinkedList;

/** Variante: una coda FIFO per classe e una quota. Dopo 4 sorpassi consecutivi passa il treno che attende da più tempo. */
public class Scambio {
    private static final int QUOTA = 4;

    private boolean occupato = false;
    // una coda FIFO per ciascuna delle 8 classi: 0 = SUD-1-A (la più prioritaria) ... 7 = NORD-2-B
    private final LinkedList<Integer>[] code;
    private final LinkedList<Integer> arrivi = new LinkedList<>(); // tutti i treni in attesa, in ordine di arrivo
    private int sorpassi = 0;

    @SuppressWarnings("unchecked")
    public Scambio() {
        code = new LinkedList[8];
        for (int i = 0; i < 8; i++) code[i] = new LinkedList<>();
    }

    /** Le tre regole in ordine: prima la direzione, poi il binario, poi la categoria. */
    private int classe(int direzione, int binario, char categoria) {
        return direzione * 4 + (binario - 1) * 2 + (categoria == 'A' ? 0 : 1);
    }

    private boolean toccaA(int classe, int id) {
        if (sorpassi >= QUOTA) return arrivi.getFirst() == id;
        return !ciSonoPiuPrioritari(classe) && code[classe].getFirst() == id;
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
        arrivi.addLast(id);
        while (occupato || !toccaA(classe, id)) wait();
        code[classe].removeFirst();
        sorpassi = arrivi.getFirst() == id ? 0 : sorpassi + 1;
        arrivi.remove(Integer.valueOf(id));
        occupato = true;
        Traccia.evento("ENTRA", id); // non rimuovere: serve alla correzione
    }

    public synchronized void esci(int id) {
        occupato = false;
        Traccia.evento("ESCE", id); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
