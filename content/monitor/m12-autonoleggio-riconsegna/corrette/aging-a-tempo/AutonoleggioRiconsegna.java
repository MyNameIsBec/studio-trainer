import java.util.*;
import java.util.concurrent.locks.*;
public class AutonoleggioRiconsegna {
    private final ReentrantLock l = new ReentrantLock();
    private final Condition arrivi = l.newCondition(), resi = l.newCondition();
    private static class R { int id; boolean prem; int pass; long da = System.nanoTime(); }
    private final List<R> attesa = new ArrayList<>();
    private int sp, vA, vB, nResi = 0; private static final long SOGLIA = 2000L * 1_000_000L;
    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) { sp = sportelli; vA = mA; vB = mB; }
    private char per(R r) { if (r.pass >= 5) return vA > 0 ? 'A' : 0; return vB > 0 ? 'B' : r.prem && vA > 0 ? 'A' : 0; }
    // chi ha diritto adesso: prima chi attende da oltre SOGLIA (aging), poi premium, poi standard; in ordine d'arrivo
    private R prossimo() {
        long ora = System.nanoTime();
        for (R r : attesa) if (ora - r.da > SOGLIA && per(r) != 0) return r;
        for (R r : attesa) if (r.prem && per(r) != 0) return r;
        for (R r : attesa) if (per(r) != 0) return r;
        return null;
    }
    public char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        l.lock();
        try {
            Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri);
            R r = new R(); r.id = id; r.prem = premium; r.pass = passeggeri; attesa.add(r);
            while (sp == 0 || nResi > 0 || prossimo() != r) arrivi.await();
            attesa.remove(r);
            char c = per(r); sp--; if (c == 'A') vA--; else vB--;
            Traccia.evento("NOLEGGIO", id, c == 'A' ? 0 : 1);
            arrivi.signalAll();
            return c;
        } finally { l.unlock(); }
    }
    public void lasciaSportello(int id) {
        l.lock(); try { sp++; Traccia.evento("LASCIA", id); resi.signal(); arrivi.signalAll(); } finally { l.unlock(); }
    }
    public void riconsegna(int id, char categoria) throws InterruptedException {
        l.lock(); try { Traccia.evento("RICHIESTA_RICONSEGNA", id, categoria == 'A' ? 0 : 1);
            nResi++; while (sp == 0) resi.await(); nResi--;
            if (categoria == 'A') vA++; else vB++;
            Traccia.evento("RICONSEGNA", id, categoria == 'A' ? 0 : 1); resi.signal(); arrivi.signalAll(); } finally { l.unlock(); }
    }
}
