import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m10: al massimo P veicoli, tutti nello stesso senso; il senso cambia solo a ponte vuoto; FIFO tra i
 * normali e tra gli speciali di ogni senso. La precedenza degli speciali e i turni del vigile si verificano solo negli
 * scenari, che partono con il ponte occupato da veicoli normali.
 */
public class PonteTest extends Harness {
    private static final int P = 3;

    public static void main(String[] args) {
        new PonteTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Ponte";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Ponte p = new Ponte(P);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Veicolo" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k, senso = r.nextInt(2);
                    Attori.pausa(r, 3);
                    p.entra(senso, r.nextInt(4) == 0, id);
                    Attori.pausa(r, 3);
                    p.esci(senso, id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, String> classe = new HashMap<>();
        Map<String, List<Integer>> attesa = new HashMap<>();
        Map<Integer, Integer> sulPonte = new HashMap<>(); // veicolo → senso
        int senso = 0;
        for (int i = 0; i < eventi.size(); i++) {
            Traccia.Evento e = eventi.get(i);
            int id = e.id();
            switch (e.tipo()) {
                case "ARRIVA" -> {
                    String c = (e.dati()[1] == 1 ? "speciali" : "normali") + " in senso " + e.dati()[0];
                    classe.put(id, c);
                    attesa.computeIfAbsent(c, x -> new ArrayList<>()).add(id);
                }
                case "CAMBIO" -> {
                    if (!sulPonte.isEmpty() && !lasciaOra(eventi, i, sulPonte)) v.add(violazione(e, "il senso cambia con veicoli ancora sul ponte: " + sulPonte.keySet()));
                    senso = id;
                }
                case "ENTRA" -> {
                    int s = e.dati()[0];
                    if (sulPonte.containsValue(1 - s)) v.add(violazione(e, "il veicolo " + id + " entra in senso " + s + " con veicoli in senso opposto sul ponte: " + sulPonte.keySet()));
                    else if (s != senso) v.add(violazione(e, "il veicolo " + id + " entra in senso " + s + " ma il senso di marcia è " + senso + " (ogni inversione deve passare da cambiaSenso)"));
                    String m = scavalcamento(attesa.getOrDefault(classe.get(id), new ArrayList<>()), id, P - sulPonte.size());
                    if (m != null) v.add(violazione(e, "FIFO tra i " + classe.get(id) + ": il veicolo " + m));
                    sulPonte.put(id, s);
                    if (sulPonte.size() > P) v.add(violazione(e, "il veicolo " + id + " entra sul ponte pieno: " + sulPonte.size() + " veicoli, massimo P = " + P));
                }
                case "ESCE" -> {
                    if (sulPonte.remove(id) == null) v.add(violazione(e, "il veicolo " + id + " esce ma non è sul ponte"));
                }
                default -> { }
            }
        }
        return v;
    }

    /** Il cambio di senso è subito prima dell'ESCE dell'ultimo veicolo, nello stesso thread: il ponte è già vuoto. */
    private static boolean lasciaOra(List<Traccia.Evento> eventi, int i, Map<Integer, Integer> sulPonte) {
        if (i + 1 == eventi.size() || sulPonte.size() != 1) return false;
        Traccia.Evento e = eventi.get(i), dopo = eventi.get(i + 1);
        return dopo.tipo().equals("ESCE") && sulPonte.containsKey(dopo.id()) && dopo.thread().equals(e.thread());
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            // P = 1: con due posti liberi insieme l'ordine tra speciale e normale non sarebbe determinato
            scenario("lo speciale in attesa passa prima del normale nello stesso senso", a -> {
                Ponte p = new Ponte(1);
                CountDownLatch via = attraversa(a, p, 0, 0);
                accoda(a, p, 1, 0, false, "il ponte è pieno (P = 1)");
                accoda(a, p, 2, 0, true, "il ponte è pieno (P = 1)");
                via.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("ENTRA").equals(List.of(0, 2, 1)), "in attesa nello stesso senso il normale 1 e poi lo speciale 2: deve entrare prima lo speciale, invece l'ordine di ingresso è " + ordine("ENTRA"));
            }),
            scenario("coda del senso attuale vuota: si cambia senso appena il ponte si svuota", a -> {
                Ponte p = new Ponte(2);
                CountDownLatch via = attraversa(a, p, 0, 0);
                accoda(a, p, 1, 1, false, "sul ponte c'è un veicolo in senso opposto");
                via.countDown();
                a.attendiEvento("ENTRA", 1, "il ponte è vuoto e in senso 0 non attende nessuno, ma il senso non cambia: il veicolo 1 resta in attesa");
                a.verifica(ordine("CAMBIO").contains(1), "il veicolo 1 è entrato in senso 1 senza un evento CAMBIO: ogni inversione deve passare da cambiaSenso()");
            }),
            scenario("dopo P ingressi il turno passa all'altro senso", a -> {
                Ponte p = new Ponte(2);
                CountDownLatch via0 = attraversa(a, p, 0, 0), via1 = attraversa(a, p, 1, 0);
                Thread due = accoda(a, p, 2, 0, false, "il ponte è pieno (P = 2)");
                accoda(a, p, 3, 1, false, "il ponte è occupato nel senso opposto");
                accoda(a, p, 4, 0, false, "il ponte è pieno (P = 2)");
                via0.countDown();
                a.attendiEvento("ESCE", 0, "il veicolo 0 non esce dal ponte");
                a.restaInAttesa(due, "ENTRA", 2, "il veicolo 2 entra in senso 0 dopo P = 2 ingressi in quel senso, mentre il veicolo 3 attende in senso 1: il ponte doveva svuotarsi e cambiare senso");
                via1.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("ENTRA").get(2) == 3, "dopo 2 ingressi in senso 0 (P = 2) e con il veicolo 3 in attesa in senso 1, il prossimo a entrare doveva essere il 3, invece l'ordine è " + ordine("ENTRA"));
            }),
            scenario("ponte vuoto: chi arriva dal senso opposto fa cambiare il senso ed entra", a -> {
                Ponte p = new Ponte(2);
                a.attore("Veicolo0", () -> {
                    p.entra(1, false, 0);
                    p.esci(1, 0);
                });
                a.attendiEvento("ENTRA", 0, "il ponte è vuoto e nessun altro attende, ma il veicolo 0 (senso 1) non entra mai: il senso cambia solo quando qualcuno esce?");
            }),
            scenario("normali in ordine di arrivo", a -> fila(a, false)),
            scenario("speciali in ordine di arrivo", a -> fila(a, true)),
            scenario("un veicolo scende: sale il primo in coda", a -> {
                Ponte p = new Ponte(2);
                CountDownLatch via0 = attraversa(a, p, 0, 0), via1 = attraversa(a, p, 1, 0);
                accoda(a, p, 2, 0, false, "il ponte è pieno (P = 2)");
                via0.countDown();
                a.attendiEvento("ENTRA", 2, "il veicolo 0 è sceso, c'è posto e dall'altra parte non attende nessuno, ma il veicolo 2 (stesso senso) resta in attesa: esci lo sveglia anche se il ponte non è vuoto?");
                via1.countDown();
            }),
            scenario("due posti liberati insieme: salgono entrambi", a -> {
                for (boolean scossa : new boolean[] {true, false}) {
                    Traccia.reset();
                    Ponte p = new Ponte(2);
                    a.attore("Primi", () -> {
                        p.entra(0, false, 0);
                        p.entra(0, false, 1);
                    });
                    a.attendiEvento("ENTRA", 1, "il veicolo 1 non entra anche se c'è posto e nessun altro attende");
                    CountDownLatch via = new CountDownLatch(1);
                    Thread[] t = new Thread[4];
                    for (int i = 2; i < 4; i++) {
                        final int id = i;
                        t[id] = a.accoda("Veicolo" + id, "ARRIVA", "ENTRA", id, "il veicolo " + id + " entra, ma il ponte è pieno (P = 2)", () -> {
                            p.entra(0, false, id);
                            via.await();
                            p.esci(0, id);
                        });
                    }
                    if (scossa) a.scuoti(p, t[2]);
                    a.insieme(p, () -> p.esci(0, 0), () -> p.esci(0, 1));
                    a.attendiEvento("ENTRA", 2, "il ponte si è svuotato ma il veicolo 2 non sale");
                    a.attendiEvento("ENTRA", 3, "il veicolo 2 è salito e c'è ancora posto, ma il veicolo 3 dello stesso senso resta in attesa (manca un notifyAll dopo l'ingresso?)");
                    via.countDown();
                    a.attendiTerminati(5000);
                }
            }),
            rinvioIndefinito("speciali senza sosta: il normale prima o poi passa", "ARRIVA", "ENTRA",
                avvisoRinvio("Gli speciali che arrivano senza sosta passano sempre prima di un normale dello stesso senso", true), a -> {
                    Ponte p = new Ponte(1);
                    return (id, speciale, via) -> {
                        p.entra(0, speciale, id);
                        via.await();
                        p.esci(0, id);
                    };
                }));
    }

    /** P = 1: tre veicoli dello stesso tipo in fila dietro a un normale. */
    private static void fila(Attori a, boolean speciali) {
        Ponte p = new Ponte(1);
        CountDownLatch via = attraversa(a, p, 0, 0);
        for (int id = 1; id <= 3; id++) accoda(a, p, id, 0, speciali, "il ponte è pieno (P = 1)");
        a.scuoti(p, "Veicolo1");
        via.countDown();
        a.attendiTerminati(5000);
        a.verifica(ordine("ENTRA").equals(List.of(0, 1, 2, 3)), "i veicoli 1, 2, 3, tutti " + (speciali ? "speciali" : "normali") + " e arrivati in quest'ordine, sono entrati nell'ordine " + ordine("ENTRA").subList(1, 4));
    }

    /** Un normale entra subito e lascia il ponte quando il latch si apre. */
    private static CountDownLatch attraversa(Attori a, Ponte p, int id, int senso) {
        CountDownLatch via = new CountDownLatch(1);
        a.attore("Veicolo" + id, () -> {
            p.entra(senso, false, id);
            via.await();
            p.esci(senso, id);
        });
        a.attendiEvento("ENTRA", id, "il veicolo " + id + " (senso " + senso + ") non entra anche se c'è posto e nessun altro attende");
        return via;
    }

    private static Thread accoda(Attori a, Ponte p, int id, int senso, boolean speciale, String perche) {
        return a.accoda("Veicolo" + id, "ARRIVA", "ENTRA", id, "il veicolo " + id + " (senso " + senso + ") entra, ma " + perche, () -> {
            p.entra(senso, speciale, id);
            p.esci(senso, id);
        });
    }
}
