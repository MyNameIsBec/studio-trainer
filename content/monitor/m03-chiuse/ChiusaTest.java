import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m03: capacità, livello giusto a ogni ingresso, livello mai cambiato con barche dentro (se non da una che
 * esce), FIFO per canale. Tra barche di canali diversi l'ordine è libero.
 */
public class ChiusaTest extends Harness {
    private static final int CAPACITA = 2;
    private static final int LIVELLO_INIZIALE = 3; // diverso da quello di ogni canale

    public static void main(String[] args) {
        new ChiusaTest().esegui(args);
    }

    /** Livelli dei canali 0, 1, 2: un array nuovo per ogni monitor, che potrebbe tenerlo o modificarlo. */
    private static int[] livelli() {
        return new int[] {0, 5, 9};
    }

    @Override
    protected String nome() {
        return "Chiusa";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Chiusa ch = new Chiusa(CAPACITA, livelli(), LIVELLO_INIZIALE);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Barca" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    int da = r.nextInt(3), a = (da + 1 + r.nextInt(2)) % 3;
                    Attori.pausa(r, 3);
                    ch.entra(da, id);
                    Attori.pausa(r, 3);
                    ch.esci(a, id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        int[] livelli = livelli();
        Map<Integer, List<Integer>> attesa = new HashMap<>();
        Set<Integer> dentro = new HashSet<>();
        int livello = LIVELLO_INIZIALE;
        for (Traccia.Evento e : eventi) {
            int id = e.id(), canale = e.dati()[0];
            switch (e.tipo()) {
                case "ARRIVA" -> attesa.computeIfAbsent(canale, x -> new ArrayList<>()).add(id);
                case "ENTRA" -> {
                    int l = e.dati()[1];
                    if (l != livelli[canale]) v.add(violazione(e, "la barca " + id + " entra dal canale " + canale + " (livello " + livelli[canale] + ") con la chiusa a livello " + l));
                    else if (!dentro.isEmpty() && l != livello) v.add(violazione(e, "la barca " + id + " porta il livello da " + livello + " a " + l + " con altre barche nella chiusa " + dentro));
                    String s = scavalcamento(attesa.getOrDefault(canale, new ArrayList<>()), id, CAPACITA - dentro.size());
                    if (s != null) v.add(violazione(e, "FIFO del canale " + canale + ": la barca " + s));
                    dentro.add(id);
                    if (dentro.size() > CAPACITA) v.add(violazione(e, "la barca " + id + " entra nella chiusa piena: " + dentro.size() + " barche, capacità " + CAPACITA));
                    livello = l;
                }
                case "ESCE" -> {
                    if (!dentro.remove(id)) v.add(violazione(e, "la barca " + id + " esce ma non è nella chiusa"));
                    livello = e.dati()[1];
                    if (livello != livelli[canale]) v.add(violazione(e, "la barca " + id + " esce nel canale " + canale + " (livello " + livelli[canale] + ") con la chiusa a livello " + livello));
                }
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("chiusa vuota a un livello diverso da quello di chi attende", a -> {
                Chiusa ch = new Chiusa(2, livelli(), LIVELLO_INIZIALE);
                a.attore("Barca0", () -> {
                    ch.entra(1, 0);
                    ch.esci(0, 0);
                });
                a.attendiEvento("ENTRA", 0, "la barca 0 resta in attesa per sempre con la chiusa vuota: nessuno porta il livello al suo canale (deadlock)");
                a.verifica(primo("ENTRA", 0).dati()[1] == livelli()[1], "la barca 0 entra dal canale 1 (livello " + livelli()[1] + ") con la chiusa a livello " + primo("ENTRA", 0).dati()[1]);
                a.attendiEvento("ESCE", 0, "la barca 0 non esce");
                a.attore("Barca1", () -> {
                    ch.entra(2, 1);
                    ch.esci(1, 1);
                });
                a.attendiEvento("ENTRA", 1, "la barca 1 resta in attesa con la chiusa vuota dopo l'uscita della barca 0: nessuno porta il livello al suo canale (deadlock)");
            }),
            scenario("chiusa piena: la terza barca attende", a -> {
                Chiusa ch = new Chiusa(2, livelli(), 0);
                CountDownLatch via0 = entra(a, ch, 0, 0, 1), via1 = entra(a, ch, 1, 0, 1);
                a.accoda("Barca2", "ARRIVA", "ENTRA", 2, "la barca 2 entra con 2 barche dentro e capacità 2", () -> {
                    ch.entra(0, 2);
                    ch.esci(1, 2);
                });
                via0.countDown();
                via1.countDown();
                a.attendiEvento("ENTRA", 2, "la barca 2 non entra dopo che la chiusa si è svuotata");
            }),
            scenario("livello diverso: si attende anche se c'è posto", a -> {
                Chiusa ch = new Chiusa(2, livelli(), 0);
                CountDownLatch via = entra(a, ch, 0, 0, 1);
                a.accoda("Barca1", "ARRIVA", "ENTRA", 1, "la barca 1 (canale 1, livello 5) entra mentre la chiusa è a livello 0 con la barca 0 dentro", () -> {
                    ch.entra(1, 1);
                    ch.esci(0, 1);
                });
                via.countDown();
                a.attendiEvento("ESCE", 0, "la barca 0 non esce");
                a.verifica(primo("ESCE", 0).dati()[1] == livelli()[1], "la barca 0 esce nel canale 1 (livello " + livelli()[1] + ") con la chiusa a livello " + primo("ESCE", 0).dati()[1]);
                a.attendiEvento("ENTRA", 1, "la barca 1 non entra dopo che la barca 0, uscendo, ha portato il livello al suo canale");
            }),
            scenario("ordine di arrivo nello stesso canale", a -> {
                Chiusa ch = new Chiusa(1, livelli(), livelli()[1]);
                // la barca 0 esce proprio nel canale 0: il livello è subito giusto per tutte e tre, conta solo l'ordine
                CountDownLatch via = entra(a, ch, 0, 1, 0);
                for (int i = 1; i <= 3; i++) {
                    final int id = i;
                    a.accoda("Barca" + id, "ARRIVA", "ENTRA", id, "la barca " + id + " entra nella chiusa piena", () -> {
                        ch.entra(0, id);
                        ch.esci(1, id);
                    });
                }
                a.scuoti(ch, "Barca1");
                via.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 2, 3)), "le barche 1, 2, 3 dello stesso canale, arrivate in quest'ordine, sono entrate nell'ordine " + ordine("ENTRA").subList(1, 4));
            }),
            scenario("due posti liberati insieme: entrano entrambe", a -> {
                for (boolean scossa : new boolean[] {true, false}) {
                    Traccia.reset();
                    Chiusa ch = new Chiusa(2, livelli(), 0);
                    for (int i = 0; i < 2; i++) {
                        final int id = i;
                        a.attore("Barca" + id, () -> ch.entra(0, id));
                        a.attendiEvento("ENTRA", id, "la barca " + id + " non entra anche se il livello è quello del suo canale e c'è posto");
                    }
                    CountDownLatch via = new CountDownLatch(1);
                    Thread[] t = new Thread[4];
                    for (int i = 2; i < 4; i++) {
                        final int id = i;
                        t[id] = a.accoda("Barca" + id, "ARRIVA", "ENTRA", id, "la barca " + id + " entra nella chiusa piena", () -> {
                            ch.entra(0, id);
                            via.await();
                            ch.esci(1, id);
                        });
                    }
                    if (scossa) a.scuoti(ch, t[2]);
                    a.insieme(ch, () -> ch.esci(1, 0), () -> ch.esci(1, 1));
                    a.attendiEvento("ENTRA", 2, "la chiusa si è svuotata ma la barca 2 non entra");
                    a.attendiEvento("ENTRA", 3, "la barca 2 è entrata e c'è un altro posto, ma la barca 3 dello stesso canale resta in attesa (manca un notifyAll dopo l'ingresso?)");
                    via.countDown();
                    a.attendiTerminati(5000);
                }
            }));
    }

    /** La barca {@code id} entra dal canale {@code da} ed esce verso {@code verso} solo quando il latch si apre. */
    private static CountDownLatch entra(Attori a, Chiusa ch, int id, int da, int verso) {
        CountDownLatch via = new CountDownLatch(1);
        a.attore("Barca" + id, () -> {
            ch.entra(da, id);
            via.await();
            ch.esci(verso, id);
        });
        a.attendiEvento("ENTRA", id, "la barca " + id + " non entra anche se il livello è quello del suo canale e c'è posto");
        return via;
    }
}
