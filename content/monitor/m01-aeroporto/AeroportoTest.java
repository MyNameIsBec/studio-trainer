import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m01: piste e posti a terra mai oltre la capacità. La precedenza degli atterraggi si verifica solo nello
 * scenario che parte con la pista occupata da un decollo (così una quota sugli atterraggi consecutivi è azzerata).
 */
public class AeroportoTest extends Harness {
    private static final int PISTE = 3, POSTI = 5;

    public static void main(String[] args) {
        new AeroportoTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Aeroporto";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Aeroporto ap = new Aeroporto(PISTE, POSTI);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Aereo" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    Attori.pausa(r, 3);
                    ap.atterraggio(id);
                    Attori.pausa(r, 3);
                    ap.fineAtterraggio();
                    Attori.pausa(r, 3);
                    ap.decollo(id);
                    Attori.pausa(r, 3);
                    ap.fineDecollo();
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        int piste = 0, aTerra = 0;
        for (Traccia.Evento e : eventi) {
            switch (e.tipo()) {
                case "ATTERRA" -> {
                    piste++;
                    aTerra++;
                    if (piste > PISTE) v.add(violazione(e, "l'aereo " + e.id() + " atterra con tutte le piste occupate: " + piste + " in uso su " + PISTE));
                    if (aTerra > POSTI) v.add(violazione(e, "l'aereo " + e.id() + " atterra senza un posto a terra: " + aTerra + " aerei per " + POSTI + " posti a terra"));
                }
                case "DECOLLA" -> {
                    piste++;
                    aTerra--;
                    if (piste > PISTE) v.add(violazione(e, "l'aereo " + e.id() + " decolla con tutte le piste occupate: " + piste + " in uso su " + PISTE));
                }
                case "FINE_ATT", "FINE_DEC" -> piste--;
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<String> avvisi(List<Traccia.Evento> eventi) {
        List<String> a = new ArrayList<>(possibileStarvation(eventi, "atterraggio", "RICHIESTA_ATT", "ATTERRA"));
        a.addAll(possibileStarvation(eventi, "decollo", "RICHIESTA_DEC", "DECOLLA"));
        return a;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("pista contesa: l'atterraggio passa prima del decollo se c'è posto a terra", a -> {
                Aeroporto ap = new Aeroporto(1, 3);
                CountDownLatch parte0 = new CountDownLatch(1), via = new CountDownLatch(1), parte1 = new CountDownLatch(1);
                a.attore("Aereo0", () -> {
                    ap.atterraggio(0);
                    ap.fineAtterraggio();
                    parte0.await();
                    ap.decollo(0);
                    via.await();
                    ap.fineDecollo();
                });
                a.attendiEvento("ATTERRA", 0, "l'aereo 0 non atterra con pista e posti liberi");
                Thread uno = a.attore("Aereo1", () -> {
                    ap.atterraggio(1);
                    ap.fineAtterraggio();
                    parte1.await();
                    ap.decollo(1);
                    ap.fineDecollo();
                });
                a.attendiEvento("ATTERRA", 1, "l'aereo 1 non atterra dopo che l'aereo 0 ha liberato la pista");
                parte0.countDown();
                a.attendiEvento("DECOLLA", 0, "l'aereo 0 non decolla con la pista libera e nessuno in attesa");
                parte1.countDown();
                a.attendiEvento("RICHIESTA_DEC", 1, "l'aereo 1 non registra RICHIESTA_DEC");
                a.restaInAttesa(uno, "DECOLLA", 1, "l'aereo 1 decolla con l'unica pista occupata");
                a.accoda("Aereo2", "RICHIESTA_ATT", "ATTERRA", 2, "l'aereo 2 atterra con l'unica pista occupata", () -> {
                    ap.atterraggio(2);
                    ap.fineAtterraggio();
                });
                via.countDown();
                a.attendiTerminati(5000);
                List<Integer> dopo = ordine("ATTERRA", "DECOLLA").subList(3, 5);
                a.verifica(dopo.equals(List.of(2, 1)),
                    "in attesa il decollo 1 e poi l'atterraggio 2, con posti a terra liberi: quando si libera la pista deve usarla prima l'atterraggio 2, invece l'ordine è " + dopo);
            }),
            scenario("terra piena: l'atterraggio attende e il decollo procede", a -> {
                Aeroporto ap = new Aeroporto(1, 1);
                CountDownLatch parte0 = new CountDownLatch(1);
                a.attore("Aereo0", () -> {
                    ap.atterraggio(0);
                    ap.fineAtterraggio();
                    parte0.await();
                    ap.decollo(0);
                    ap.fineDecollo();
                });
                a.attendiEvento("ATTERRA", 0, "l'aereo 0 non atterra con pista e posti liberi");
                a.accoda("Aereo1", "RICHIESTA_ATT", "ATTERRA", 1, "l'aereo 1 atterra senza un posto a terra libero", () -> {
                    ap.atterraggio(1);
                    ap.fineAtterraggio();
                });
                parte0.countDown();
                a.attendiEvento("DECOLLA", 0, "a terra è pieno e la pista è libera: l'aereo 0 deve poter decollare anche se un atterraggio è in attesa (altrimenti è deadlock)");
                a.attendiEvento("ATTERRA", 1, "l'aereo 1 non atterra dopo che il decollo ha liberato pista e posto a terra");
            }));
    }
}
