import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness della fixture t-prio: sportello singolo, urgenti prima dei normali. Stress piccolo (F21: 6 thread × 2
 * operazioni) così anche la variante lenta (50 ms in ogni metodo) resta sotto il limite complessivo; la priorità si
 * verifica solo nello scenario deterministico, che parte con lo sportello occupato da un normale.
 */
public class PrioTest extends Harness {
    public static void main(String[] args) {
        new PrioTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Prio";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Prio p = new Prio();
        for (int i = 0; i < 6; i++) {
            final int id = i;
            final boolean urgente = i % 3 == 0;
            final Random r = new Random(rnd.nextLong());
            attori.avvia((urgente ? "U" : "N") + id, () -> {
                try {
                    for (int k = 0; k < 2; k++) {
                        Attori.pausa(r, 3);
                        p.richiedi(urgente, id);
                        Attori.pausa(r, 3);
                        p.rilascia(id);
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
        int dentro = -1;
        for (Traccia.Evento e : eventi) {
            if (e.tipo().equals("ENTRA")) {
                if (dentro >= 0) v.add(violazione(e, "il thread " + e.id() + " entra mentre lo sportello è occupato da " + dentro));
                dentro = e.id();
            } else if (e.tipo().equals("ESCE")) {
                if (dentro != e.id()) v.add(violazione(e, "il thread " + e.id() + " lascia uno sportello che non occupa"));
                dentro = -1;
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(new Scenario() {
            public String nome() {
                return "l'urgente in attesa passa prima del normale arrivato prima";
            }

            public void esegui(Attori a) throws Exception {
                Prio p = new Prio();
                CountDownLatch via = new CountDownLatch(1);
                Thread primo = a.avvia("Occupa0", () -> {
                    try {
                        p.richiedi(false, 0);
                        via.await();
                        p.rilascia(0);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    }
                });
                a.attendiBloccato(primo, 2000);
                try {
                    a.verifica(Traccia.eventi().stream().anyMatch(e -> e.tipo().equals("ENTRA") && e.id() == 0),
                        "il primo normale non riesce a occupare lo sportello libero");
                    Thread normale = a.avvia("Normale1", () -> cliente(p, false, 1));
                    a.attendiBloccato(normale, 2000);
                    Thread urgente = a.avvia("Urgente2", () -> cliente(p, true, 2));
                    a.attendiBloccato(urgente, 2000);
                    a.verifica(Traccia.eventi().stream().filter(e -> e.tipo().equals("ENTRA")).count() == 1,
                        "un cliente è entrato con lo sportello occupato");
                } finally {
                    via.countDown();
                }
                a.attendiTerminati(5000);
                List<Integer> ordine = new ArrayList<>();
                for (Traccia.Evento e : Traccia.eventi()) if (e.tipo().equals("ENTRA")) ordine.add(e.id());
                a.verifica(ordine.equals(List.of(0, 2, 1)),
                    "ordine di ingresso " + ordine + ": atteso [0, 2, 1] (l'urgente 2 prima del normale 1, arrivato prima)");
            }
        });
    }

    private static void cliente(Prio p, boolean urgente, int id) {
        try {
            p.richiedi(urgente, id);
            p.rilascia(id);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
