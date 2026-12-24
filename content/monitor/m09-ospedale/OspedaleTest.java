import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m09: visite in corso mai oltre i medici, FIFO tra urgenti e tra non urgenti, numero crescente tra i
 * programmati presenti. Le precedenze tra tipi si verificano solo negli scenari, con l'unico medico occupato da un non
 * urgente, così un aging o una quota restano corretti.
 */
public class OspedaleTest extends Harness {
    private static final int MEDICI = 3;
    private static final int URGENTE = 0, PROGRAMMATO = 1, NON_URGENTE = 2;
    private static final String[] TIPI = {"urgente", "programmato", "non urgente"};

    public static void main(String[] args) {
        new OspedaleTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Ospedale";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Ospedale o = new Ospedale(MEDICI);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Paziente" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    Attori.pausa(r, 3);
                    visita(o, r.nextInt(3), 1 + id * 37 % 101, id); // numeri tutti diversi e in ordine sparso
                    Attori.pausa(r, 3);
                    o.fineVisita(id);
                }
            });
        }
    }

    private static void visita(Ospedale o, int tipo, int numero, int id) throws InterruptedException {
        if (tipo == URGENTE) o.visitaUrgente(id);
        else if (tipo == PROGRAMMATO) o.visitaProgrammata(numero, id);
        else o.visitaNonUrgente(id);
    }

    /** Un programmato in attesa: poteva è vero se in qualche istante i medici liberi bastavano anche per chi ha un numero minore. */
    private static final class Programmato {
        final int numero;
        boolean poteva = false;

        Programmato(int numero) {
            this.numero = numero;
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, List<Integer>> fifo = Map.of(URGENTE, new ArrayList<>(), NON_URGENTE, new ArrayList<>());
        Map<Integer, Programmato> programmati = new HashMap<>();
        int inVisita = 0;
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "ARRIVA" -> {
                    if (e.dati()[0] == PROGRAMMATO) programmati.put(id, new Programmato(e.dati()[1]));
                    else fifo.get(e.dati()[0]).add(id);
                }
                case "VISITA" -> {
                    int tipo = e.dati()[0];
                    if (tipo == PROGRAMMATO) {
                        Programmato p = programmati.remove(id);
                        if (p != null && !p.poteva) {
                            int minimo = programmati.values().stream().mapToInt(x -> x.numero).min().orElse(p.numero);
                            if (minimo < p.numero) v.add(violazione(e, "il programmato " + id + " con numero " + p.numero + " è visitato prima di quello con numero " + minimo + ", già in attesa"));
                        }
                    } else {
                        String s = scavalcamento(fifo.get(tipo), id, MEDICI - inVisita);
                        if (s != null) v.add(violazione(e, "FIFO tra i pazienti di tipo " + TIPI[tipo] + ": il paziente " + s));
                    }
                    if (++inVisita > MEDICI) v.add(violazione(e, "la visita del paziente " + id + " inizia con tutti i medici occupati: " + inVisita + " visite in corso, " + MEDICI + " medici"));
                }
                case "FINE" -> inVisita--;
                default -> { }
            }
            for (Programmato p : programmati.values()) {
                long minori = programmati.values().stream().filter(x -> x.numero < p.numero).count();
                if (MEDICI - inVisita > minori) p.poteva = true;
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            attesa("un urgente passa prima di un non urgente", new int[][] {{NON_URGENTE, -1}, {URGENTE, -1}}, List.of(2, 1)),
            attesa("un programmato passa prima di un non urgente", new int[][] {{NON_URGENTE, -1}, {PROGRAMMATO, 4}}, List.of(2, 1)),
            attesa("un urgente passa prima di un programmato", new int[][] {{PROGRAMMATO, 4}, {URGENTE, -1}}, List.of(2, 1)),
            attesa("programmati in ordine di numero, non di arrivo", new int[][] {{PROGRAMMATO, 7}, {PROGRAMMATO, 3}, {PROGRAMMATO, 5}}, List.of(2, 3, 1)),
            attesa("urgenti in ordine di arrivo", new int[][] {{URGENTE, -1}, {URGENTE, -1}, {URGENTE, -1}}, List.of(1, 2, 3)),
            attesa("non urgenti in ordine di arrivo", new int[][] {{NON_URGENTE, -1}, {NON_URGENTE, -1}, {NON_URGENTE, -1}}, List.of(1, 2, 3)),
            scenario("due medici liberati insieme: visitano entrambi", a -> {
                for (boolean scossa : new boolean[] {true, false}) {
                    Traccia.reset();
                    Ospedale o = new Ospedale(2);
                    a.attore("Primi", () -> {
                        o.visitaNonUrgente(0);
                        o.visitaNonUrgente(1);
                    });
                    a.attendiEvento("VISITA", 1, "il paziente 1 non viene visitato anche se il secondo medico è libero e nessuno attende");
                    CountDownLatch via = new CountDownLatch(1);
                    Thread[] t = new Thread[4];
                    for (int i = 2; i < 4; i++) {
                        final int id = i;
                        t[id] = a.accoda("Paziente" + id, "ARRIVA", "VISITA", id, "il paziente " + id + " è visitato mentre i due medici sono occupati", () -> {
                            visita(o, id == 3 ? URGENTE : NON_URGENTE, -1, id);
                            via.await();
                            o.fineVisita(id);
                        });
                    }
                    if (scossa) a.scuoti(o, t[2]);
                    a.insieme(o, () -> o.fineVisita(0), () -> o.fineVisita(1));
                    a.attendiEvento("VISITA", 3, "si sono liberati due medici ma l'urgente 3 non viene visitato");
                    a.attendiEvento("VISITA", 2, "si sono liberati due medici: uno visita l'urgente 3 e l'altro è libero, ma il non urgente 2, che gli aveva ceduto il passo, resta in attesa (manca un notifyAll dopo l'inizio della visita?)");
                    via.countDown();
                    a.attendiTerminati(5000);
                }
            }),
            rinvioIndefinito("urgenti senza sosta: il programmato prima o poi è visitato", "ARRIVA", "VISITA",
                avvisoRinvio("Gli urgenti che arrivano senza sosta passano sempre prima di un programmato", false), a -> {
                    Ospedale o = new Ospedale(1);
                    // due tipi vicini: un aging che sale di un livello alla volta non deve sembrare una precedenza rigida
                    return (id, urgente, via) -> {
                        visita(o, urgente ? URGENTE : PROGRAMMATO, urgente ? -1 : id, id);
                        via.await();
                        o.fineVisita(id);
                    };
                }));
    }

    /** L'unico medico visita il non urgente 0; arrivano, uno dopo l'altro, i pazienti 1, 2, … ({tipo, numero}). */
    private static Scenario attesa(String nome, int[][] pazienti, List<Integer> atteso) {
        return scenario(nome, a -> {
            Ospedale o = new Ospedale(1);
            CountDownLatch via = new CountDownLatch(1);
            a.attore("Paziente0", () -> {
                o.visitaNonUrgente(0);
                via.await();
                o.fineVisita(0);
            });
            a.attendiEvento("VISITA", 0, "il paziente 0 non viene visitato anche se il medico è libero e nessuno attende");
            StringBuilder arrivi = new StringBuilder();
            for (int i = 1; i <= pazienti.length; i++) {
                final int id = i, tipo = pazienti[i - 1][0], numero = pazienti[i - 1][1];
                arrivi.append(i > 1 ? ", " : "").append(id).append(" (").append(TIPI[tipo]).append(tipo == PROGRAMMATO ? " numero " + numero : "").append(")");
                a.accoda("Paziente" + id, "ARRIVA", "VISITA", id, "il paziente " + id + " è visitato mentre l'unico medico è occupato", () -> {
                    visita(o, tipo, numero, id);
                    o.fineVisita(id);
                });
            }
            a.scuoti(o, "Paziente1");
            via.countDown();
            a.attendiTerminati(5000);
            List<Integer> ordine = ordine("VISITA").subList(1, pazienti.length + 1);
            a.verifica(ordine.equals(atteso), "arrivati nell'ordine " + arrivi + ": visite attese " + atteso + ", avvenute " + ordine);
        });
    }
}
