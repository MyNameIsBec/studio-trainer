import java.util.ArrayList;
import java.util.List;

/**
 * Traccia degli eventi di un monitor. Gli scheletri chiamano {@link #evento} DENTRO i metodi synchronized, nel punto
 * in cui avviene il passaggio di stato: l'ordine degli eventi è quindi l'ordine reale dei passaggi di stato, e gli
 * invarianti si verificano ricostruendo lo stato evento per evento.
 */
public final class Traccia {
    public record Evento(long seq, long nanos, String thread, String tipo, int id, int[] dati) {
        /** Formato mostrato nel report: {@code #seq thread TIPO id dati…}. */
        @Override
        public String toString() {
            StringBuilder sb = new StringBuilder();
            sb.append('#').append(seq).append(' ').append(thread).append(' ').append(tipo).append(' ').append(id);
            for (int d : dati) sb.append(' ').append(d);
            return sb.toString();
        }
    }

    private static final List<Evento> EVENTI = new ArrayList<>();
    private static long seq = 0;

    private Traccia() {
    }

    public static synchronized void evento(String tipo, int id, int... dati) {
        seq++;
        EVENTI.add(new Evento(seq, System.nanoTime(), Thread.currentThread().getName(), tipo, id, dati.clone()));
    }

    /** Copia degli eventi registrati dall'ultimo {@link #reset}. */
    public static synchronized List<Evento> eventi() {
        return new ArrayList<>(EVENTI);
    }

    public static synchronized void reset() {
        EVENTI.clear();
        seq = 0;
    }

    /** Numero di eventi dall'ultimo reset: il harness lo usa per riconoscere l'assenza di progresso. */
    static synchronized long contatore() {
        return seq;
    }
}
