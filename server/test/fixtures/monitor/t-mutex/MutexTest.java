import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/** Harness della fixture t-mutex: capacità 2, eventi ENTRA/ESCE. */
public class MutexTest extends Harness {
    static final int CAPACITA = 2;

    public static void main(String[] args) {
        new MutexTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Mutex";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Mutex m = new Mutex(CAPACITA);
        for (int i = 0; i < 8; i++) {
            final int id = i;
            final Random r = new Random(rnd.nextLong());
            attori.avvia("T" + id, () -> {
                try {
                    for (int k = 0; k < 3; k++) {
                        Attori.pausa(r, 3);
                        m.entra(id);
                        Attori.pausa(r, 3);
                        m.esci(id);
                    }
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        List<Integer> dentro = new ArrayList<>();
        for (Traccia.Evento e : eventi) {
            if (e.tipo().equals("ENTRA")) {
                dentro.add(e.id());
                if (dentro.size() > CAPACITA) {
                    v.add(violazione(e, "capacità superata: " + dentro.size() + " thread nella sala " + dentro + " (massimo " + CAPACITA + ")"));
                }
            } else if (e.tipo().equals("ESCE")) {
                if (!dentro.remove(Integer.valueOf(e.id()))) {
                    v.add(violazione(e, "il thread " + e.id() + " esce senza essere entrato"));
                }
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(new Scenario() {
            public String nome() {
                return "il terzo attende finché la sala è piena";
            }

            public void esegui(Attori a) throws Exception {
                Mutex m = new Mutex(CAPACITA);
                CountDownLatch via = new CountDownLatch(1);
                for (int id = 0; id < 2; id++) {
                    final int t = id;
                    Thread th = a.avvia("Dentro" + t, () -> {
                        try {
                            m.entra(t);
                            via.await();
                            m.esci(t);
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                        }
                    });
                    a.attendiBloccato(th, 2000);
                }
                Thread terzo = a.avvia("Terzo", () -> {
                    try {
                        m.entra(2);
                        m.esci(2);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
                a.attendiBloccato(terzo, 2000);
                a.verifica(Traccia.eventi().stream().noneMatch(e -> e.tipo().equals("ENTRA") && e.id() == 2),
                    "il terzo thread è entrato con la sala piena");
                via.countDown();
                a.attendiTerminati(5000);
                a.verifica(Traccia.eventi().stream().filter(e -> e.tipo().equals("ENTRA")).count() == 3,
                    "il terzo thread non è mai entrato dopo l'uscita degli altri");
            }
        });
    }
}
