import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m07: postazioni assistite e self-drop mai oltre la capacità. Le precedenze (gruppi, bagagli grandi,
 * ordinari) si verificano solo negli scenari, con l'unica postazione assistita occupata da un ordinario.
 */
public class CheckInTest extends Harness {
    private static final int N = 5, ASSISTITE = N / 2, SELF_DROP = N - N / 2;

    public static void main(String[] args) {
        new CheckInTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "CheckIn";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        CheckIn c = new CheckIn(N);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Passeggero" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k, tipo = (t + k) % 4; // tutti i tipi compaiono in ogni round
                    Attori.pausa(r, 3);
                    if (tipo == 3) {
                        c.richiediSelfDrop(id);
                        Attori.pausa(r, 3);
                        c.rilasciaSelfDrop();
                    } else {
                        c.richiediAssistito(tipo == 0, tipo == 1 || (tipo == 0 && r.nextBoolean()), id);
                        Attori.pausa(r, 3);
                        c.rilasciaAssistito();
                    }
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        int assistite = 0, selfDrop = 0;
        for (Traccia.Evento e : eventi) {
            switch (e.tipo()) {
                case "ASSISTITO" -> {
                    if (++assistite > ASSISTITE) v.add(violazione(e, "il passeggero " + e.id() + " usa il check-in assistito, già pieno: " + assistite + " postazioni in uso su " + ASSISTITE + " (n = " + N + ")"));
                }
                case "SELFDROP" -> {
                    if (++selfDrop > SELF_DROP) v.add(violazione(e, "il passeggero " + e.id() + " usa il self-drop, già pieno: " + selfDrop + " postazioni in uso su " + SELF_DROP + " (n = " + N + ")"));
                }
                case "RILASCIO_A" -> assistite--;
                case "RILASCIO_S" -> selfDrop--;
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            coppia("un gruppo passa prima di un ordinario", 2, 0),
            coppia("un bagaglio grande passa prima di un ordinario", 2, 1),
            coppia("un gruppo passa prima di un bagaglio grande", 1, 0),
            coppia("un gruppo con bagaglio grande conta come gruppo", 1, 0, true),
            scenario("self-drop pieno: si attende, e l'assistito resta indipendente", a -> {
                CheckIn c = new CheckIn(2);
                CountDownLatch via = new CountDownLatch(1);
                a.attore("Passeggero0", () -> {
                    c.richiediSelfDrop(0);
                    via.await();
                    c.rilasciaSelfDrop();
                });
                a.attendiEvento("SELFDROP", 0, "il passeggero 0 non ottiene il self-drop libero");
                Thread uno = a.accoda("Passeggero1", "RICHIESTA", "SELFDROP", 1, "il passeggero 1 usa l'unico self-drop, già occupato", () -> {
                    c.richiediSelfDrop(1);
                    c.rilasciaSelfDrop();
                });
                a.attore("Passeggero2", () -> {
                    c.richiediAssistito(false, true, 2);
                    c.rilasciaAssistito();
                });
                a.attendiEvento("ASSISTITO", 2, "il passeggero 2 non ottiene la postazione assistita libera perché il self-drop è pieno");
                // Il risveglio dato da questo rilascio deve essere passato: se no coprirebbe la mancanza di quello del self-drop.
                a.attendiEvento("RILASCIO_A", -1, "il passeggero 2 non rilascia la postazione assistita");
                a.restaInAttesa(uno, "SELFDROP", 1, "il passeggero 1 usa l'unico self-drop, già occupato");
                via.countDown();
                a.attendiEvento("SELFDROP", 1, "il passeggero 1 non ottiene il self-drop dopo che si è liberato");
            }),
            scenario("assistito pieno: il self-drop resta indipendente", a -> {
                CheckIn c = new CheckIn(2);
                CountDownLatch via = assistito(a, c, 0);
                a.accoda("Passeggero1", "RICHIESTA", "ASSISTITO", 1, "il passeggero 1 usa l'unica postazione assistita, già occupata", () -> {
                    c.richiediAssistito(false, false, 1);
                    c.rilasciaAssistito();
                });
                a.attore("Passeggero2", () -> {
                    c.richiediSelfDrop(2);
                    c.rilasciaSelfDrop();
                });
                a.attendiEvento("SELFDROP", 2, "il passeggero 2 non ottiene il self-drop libero perché l'assistito è pieno");
                via.countDown();
            }),
            scenario("n dispari: la postazione in più è self-drop", a -> {
                CheckIn c = new CheckIn(3);
                CountDownLatch via = assistito(a, c, 0);
                a.accoda("Passeggero1", "RICHIESTA", "ASSISTITO", 1, "con n = 3 la postazione assistita è una sola, ma il passeggero 1 ne usa una seconda", () -> {
                    c.richiediAssistito(false, false, 1);
                    c.rilasciaAssistito();
                });
                a.attore("Passeggeri", () -> {
                    c.richiediSelfDrop(2);
                    c.richiediSelfDrop(3);
                });
                a.attendiEvento("SELFDROP", 3, "con n = 3 i self-drop sono due, ma il secondo non è disponibile");
                via.countDown();
            }),
            scenario("due postazioni liberate insieme: passano entrambi", a -> {
                CheckIn c = new CheckIn(4);
                a.attore("Occupanti", () -> {
                    c.richiediAssistito(false, false, 0);
                    c.richiediAssistito(false, false, 1);
                });
                a.attendiEvento("ASSISTITO", 1, "con n = 4 le postazioni assistite sono due, ma la seconda non è disponibile");
                CountDownLatch via = new CountDownLatch(1);
                for (int i = 2; i <= 3; i++) {
                    final int id = i;
                    a.accoda("Passeggero" + id, "RICHIESTA", "ASSISTITO", id, "il passeggero " + id + " usa una postazione assistita, ma sono occupate", () -> {
                        c.richiediAssistito(id == 3, false, id);
                        via.await();
                        c.rilasciaAssistito();
                    });
                }
                a.insieme(c, c::rilasciaAssistito, c::rilasciaAssistito);
                a.attendiEvento("ASSISTITO", 3, "si sono liberate due postazioni ma il gruppo 3 resta in attesa");
                a.attendiEvento("ASSISTITO", 2, "si sono liberate due postazioni: il gruppo 3 ne usa una e l'altra è libera, ma l'ordinario 2, che gli aveva ceduto il passo, resta in attesa (manca un notifyAll dopo l'ingresso?)");
                via.countDown();
            }));
    }

    /** Un ordinario occupa una postazione assistita finché il latch non si apre. */
    private static CountDownLatch assistito(Attori a, CheckIn c, int id) {
        CountDownLatch via = new CountDownLatch(1);
        a.attore("Passeggero" + id, () -> {
            c.richiediAssistito(false, false, id);
            via.await();
            c.rilasciaAssistito();
        });
        a.attendiEvento("ASSISTITO", id, "il passeggero " + id + " non ottiene una postazione assistita libera");
        return via;
    }

    private static final String[] TIPI = {"un gruppo", "un passeggero con bagaglio grande", "un ordinario"};

    /** L'unica postazione assistita è occupata da un ordinario; attendono 1 (tipo primo) e poi 2 (tipo secondo), che ha la precedenza. */
    private static Scenario coppia(String nome, int primo, int secondo) {
        return coppia(nome, primo, secondo, false);
    }

    /** {@code gruppoConBagaglio}: il gruppo ha anche un bagaglio grande, che non cambia la sua precedenza. */
    private static Scenario coppia(String nome, int primo, int secondo, boolean gruppoConBagaglio) {
        return scenario(nome, a -> {
            CheckIn c = new CheckIn(2);
            CountDownLatch via = new CountDownLatch(1);
            a.attore("Passeggero0", () -> {
                c.richiediAssistito(false, false, 0);
                via.await();
                c.rilasciaAssistito();
            });
            a.attendiEvento("ASSISTITO", 0, "il passeggero 0 non ottiene la postazione assistita libera");
            int[] tipi = {2, primo, secondo};
            for (int i = 1; i <= 2; i++) {
                final int id = i;
                a.accoda("Passeggero" + id, "RICHIESTA", "ASSISTITO", id, "il passeggero " + id + " usa l'unica postazione assistita, già occupata", () -> {
                    c.richiediAssistito(tipi[id] == 0, tipi[id] == 1 || (tipi[id] == 0 && gruppoConBagaglio), id);
                    c.rilasciaAssistito();
                });
            }
            via.countDown();
            a.attendiTerminati(5000);
            a.verifica(ordine("ASSISTITO").equals(List.of(0, 2, 1)), "in attesa il passeggero 1 (" + TIPI[primo] + ") e poi il 2 (" + TIPI[secondo]
                + "): quando la postazione si libera deve passare prima il 2, ma l'ordine è " + ordine("ASSISTITO"));
        });
    }
}
