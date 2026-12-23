import java.util.*;
import java.util.concurrent.locks.*;
public class Piscina {
    private final Lock lock = new ReentrantLock();
    private final Condition cAbb = lock.newCondition(), cStd = lock.newCondition(), cVel = lock.newCondition();
    private final Deque<Integer> qA = new ArrayDeque<>(), qS = new ArrayDeque<>(), qV = new ArrayDeque<>();
    private final int[] occ; private final int M, C1, C2; private int fila = 0;
    public Piscina(int M, int N, int C1, int C2) { this.M = M; this.C1 = C1; this.C2 = C2; occ = new int[M + N]; }
    private int std() { for (int i = 0; i < M; i++) if (occ[i] < C1) return i; return -1; }
    private int vel() { for (int i = M; i < occ.length; i++) if (occ[i] < C2) return i; return -1; }
    private void sveglia() { cAbb.signalAll(); cStd.signalAll(); cVel.signalAll(); }
    public int entra(int id, boolean abbonato, boolean veloce) throws InterruptedException {
        lock.lock();
        try {
            Traccia.evento("RICHIESTA", id, abbonato ? 1 : 0, veloce ? 1 : 0);
            Deque<Integer> q = abbonato ? qA : veloce ? qV : qS;
            Condition c = abbonato ? cAbb : veloce ? cVel : cStd;
            q.addLast(id);
            int k;
            while (true) {
                k = veloce ? vel() : std();
                if (abbonato && k < 0) k = veloce ? std() : vel();
                boolean turno = q.peekFirst() == id;
                boolean prec = abbonato ? !(fila >= 3 && altroOccasionalePuo()) : qA.isEmpty() || fila >= 3;
                if (turno && prec && k >= 0) break;
                c.await();
            }
            q.removeFirst(); occ[k]++; fila = abbonato ? fila + 1 : 0;
            Traccia.evento("ENTRA", id, k);
            sveglia();
            return k;
        } finally { lock.unlock(); }
    }
    private boolean altroOccasionalePuo() { return (!qS.isEmpty() && std() >= 0) || (!qV.isEmpty() && vel() >= 0); }
    public void esci(int id, int k) {
        lock.lock();
        try { occ[k]--; Traccia.evento("ESCE", id, k); sveglia(); } finally { lock.unlock(); }
    }
}
