import java.util.*;
import java.util.concurrent.locks.*;
public class Ponte {
    private int senso = 0; private final int P; private int n = 0, entrati = 0;
    private final ReentrantLock lk = new ReentrantLock();
    private final Condition[] lato = { lk.newCondition(), lk.newCondition() };
    private final TreeMap<Long, Integer>[] q; private long t = 0; // chiave: speciali prima
    @SuppressWarnings("unchecked") public Ponte(int P) { this.P = P; q = new TreeMap[] { new TreeMap<Long, Integer>(), new TreeMap<Long, Integer>() }; }
    private void cambiaSenso() { senso = 1 - senso; entrati = 0; Traccia.evento("CAMBIO", senso); }
    // pigro: chi attende dall'altra parte, svegliato, fa da vigile
    private boolean posso(int s, long k) {
        if (q[s].firstKey() != k) return false;
        if (senso != s) { if (n == 0 && (q[senso].isEmpty() || entrati >= P)) cambiaSenso(); else return false; }
        return n < P && !(entrati >= P && !q[1 - s].isEmpty());
    }
    public void entra(int s, boolean speciale, int id) throws InterruptedException {
        lk.lock();
        try {
            Traccia.evento("ARRIVA", id, s, speciale ? 1 : 0);
            long k = (speciale ? 0 : 1L << 40) + t++; q[s].put(k, id);
            while (!posso(s, k)) lato[s].await();
            q[s].remove(k); n++; entrati++;
            Traccia.evento("ENTRA", id, s);
            lato[0].signalAll(); lato[1].signalAll();
        } finally { lk.unlock(); }
    }
    public void esci(int s, int id) {
        lk.lock(); try { n--; Traccia.evento("ESCE", id, s); lato[0].signalAll(); lato[1].signalAll(); } finally { lk.unlock(); }
    }
}
