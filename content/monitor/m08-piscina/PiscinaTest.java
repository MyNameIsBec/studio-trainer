import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m08: capienza di ogni corsia, tipo di corsia ammesso, FIFO tra occasionali dello stesso tipo e tra
 * abbonati. La precedenza degli abbonati si verifica solo negli scenari, con le corsie occupate da occasionali, così
 * una quota sugli abbonati consecutivi resta corretta.
 */
public class PiscinaTest extends Harness {
    private static final int M = 2, N = 2, C1 = 2, C2 = 3;

    public static void main(String[] args) {
        new PiscinaTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Piscina";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Piscina p = new Piscina(M, N, C1, C2);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    Attori.pausa(r, 3);
                    int corsia = p.entra(id, r.nextInt(5) < 2, r.nextBoolean());
                    Attori.pausa(r, 3);
                    p.esci(id, corsia);
                }
            });
        }
    }

    private static final class Cliente {
        final boolean abbonato, veloce;
        /** In ogni istante dalla richiesta il tipo preferito aveva posti anche per tutti gli altri che potevano prenderli. */
        boolean semprePosto = true;

        Cliente(boolean abbonato, boolean veloce) {
            this.abbonato = abbonato;
            this.veloce = veloce;
        }

        String coda() {
            return abbonato ? "abbonati" : veloce ? "occasionali per le corsie veloci" : "occasionali per le corsie standard";
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, Cliente> attesa = new HashMap<>();
        Map<String, List<Integer>> code = new HashMap<>();
        Map<Integer, Integer> corsiaDi = new HashMap<>();
        List<Set<Integer>> corsie = new ArrayList<>();
        for (int c = 0; c < M + N; c++) corsie.add(new HashSet<>());
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "RICHIESTA" -> {
                    Cliente c = new Cliente(e.dati()[0] == 1, e.dati()[1] == 1);
                    attesa.put(id, c);
                    code.computeIfAbsent(c.coda(), x -> new ArrayList<>()).add(id);
                }
                case "ENTRA" -> {
                    int corsia = e.dati()[0];
                    Cliente c = attesa.remove(id);
                    if (c == null || corsia < 0 || corsia >= M + N) {
                        v.add(violazione(e, "il cliente " + id + " entra nella corsia " + corsia + ": le corsie vanno da 0 a " + (M + N - 1)));
                        continue;
                    }
                    boolean veloce = corsia >= M;
                    int liberiTipo = liberi(corsie, c.veloce), liberiTutti = liberi(corsie, true) + liberi(corsie, false);
                    if (!c.abbonato && veloce != c.veloce) {
                        v.add(violazione(e, "l'occasionale " + id + " ha scelto una corsia " + tipo(c.veloce) + " ma entra in una " + tipo(veloce) + " (corsia " + corsia + ")"));
                    }
                    if (c.abbonato && veloce != c.veloce && c.semprePosto) {
                        v.add(violazione(e, "l'abbonato " + id + " preferisce una corsia " + tipo(c.veloce) + ", dove c'è posto, ma entra in una " + tipo(veloce)));
                    }
                    String s = scavalcamento(code.get(c.coda()), id, c.abbonato ? liberiTutti : liberiTipo);
                    if (s != null) v.add(violazione(e, "FIFO degli " + c.coda() + ": il cliente " + s));
                    corsie.get(corsia).add(id);
                    corsiaDi.put(id, corsia);
                    int max = veloce ? C2 : C1;
                    if (corsie.get(corsia).size() > max) {
                        v.add(violazione(e, "il cliente " + id + " entra nella corsia " + corsia + " (" + tipo(veloce) + ") già piena: " + corsie.get(corsia).size() + " nuotatori, capienza " + max));
                    }
                }
                case "ESCE" -> {
                    Integer corsia = corsiaDi.remove(id);
                    if (corsia == null || corsia != e.dati()[0]) {
                        v.add(violazione(e, "il cliente " + id + " esce dalla corsia " + e.dati()[0] + " ma era entrato nella corsia " + corsia + " (entra deve restituire la corsia dell'evento ENTRA)"));
                    }
                    if (corsia != null) corsie.get(corsia).remove(id);
                }
                default -> { }
            }
            for (Cliente c : attesa.values()) {
                if (!c.abbonato) continue;
                long altri = attesa.values().stream().filter(x -> x != c && (x.abbonato || x.veloce == c.veloce)).count();
                if (liberi(corsie, c.veloce) <= altri) c.semprePosto = false;
            }
        }
        return v;
    }

    private static int liberi(List<Set<Integer>> corsie, boolean veloci) {
        int n = 0;
        for (int c = veloci ? M : 0; c < (veloci ? M + N : M); c++) n += Math.max(0, (veloci ? C2 : C1) - corsie.get(c).size());
        return n;
    }

    private static String tipo(boolean veloce) {
        return veloce ? "veloce" : "standard";
    }

    // Negli scenari M = N = 1: la corsia 0 è la standard, la 1 è la veloce.
    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("l'abbonato in attesa passa prima dell'occasionale", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via0 = occupa(a, p, 0, false, false, 0), via1 = occupa(a, p, 1, false, true, 1);
                accoda(a, p, 2, false, false);
                accoda(a, p, 3, true, false);
                via0.countDown();
                a.attendiEvento("ENTRA", 3, "la corsia standard si è liberata ma l'abbonato 3 non entra");
                a.attendiEvento("ENTRA", 2, "l'occasionale 2 non entra dopo l'uscita dell'abbonato 3");
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 3, 2)), "in attesa l'occasionale 2 e poi l'abbonato 3: quando si libera la corsia standard deve entrare prima l'abbonato, invece l'ordine di ingresso è " + ordine("ENTRA"));
                via1.countDown();
            }),
            scenario("all'abbonato si offre l'altro tipo di corsia, all'occasionale no", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via0 = occupa(a, p, 0, false, false, 0);
                CountDownLatch via1 = occupa(a, p, 1, true, false, 1);
                via1.countDown();
                a.attendiEvento("ESCE", 1, "l'abbonato 1 non riesce a uscire");
                accoda(a, p, 2, false, false);
                via0.countDown();
            }),
            scenario("corsie libere: l'abbonato riceve il tipo preferito", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                occupa(a, p, 0, true, true, 1).countDown();
                occupa(a, p, 1, true, false, 0).countDown();
            }),
            scenario("occasionali dello stesso tipo in ordine di arrivo", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via = occupa(a, p, 0, false, false, 0);
                for (int id = 1; id <= 3; id++) accoda(a, p, id, false, false);
                a.scuoti(p, "Cliente1");
                via.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 2, 3)), "gli occasionali 1, 2, 3 per la corsia standard, arrivati in quest'ordine, sono entrati nell'ordine " + ordine("ENTRA").subList(1, 4));
            }),
            scenario("capienza diversa per tipo di corsia", a -> {
                Piscina p = new Piscina(1, 1, 1, 2);
                List<CountDownLatch> vie = List.of(occupa(a, p, 0, false, false, 0), occupa(a, p, 1, false, true, 1), occupa(a, p, 2, false, true, 1));
                accoda(a, p, 3, false, false);
                accoda(a, p, 4, false, true);
                for (CountDownLatch via : vie) via.countDown();
            }),
            scenario("l'abbonato in attesa accetta il primo posto che si libera", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via0 = occupa(a, p, 0, false, false, 0), via1 = occupa(a, p, 1, false, true, 1);
                accoda(a, p, 2, true, false);
                via1.countDown();
                a.attendiEvento("ENTRA", 2, "si è liberata la corsia veloce ma l'abbonato 2, in attesa, aspetta ancora la standard: dalla lista deve accettare il primo posto di qualsiasi tipo");
                via0.countDown();
            }),
            scenario("la precedenza degli abbonati vale anche per le corsie veloci", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via0 = occupa(a, p, 0, false, false, 0), via1 = occupa(a, p, 1, false, true, 1);
                accoda(a, p, 2, false, true);
                accoda(a, p, 3, true, true);
                via1.countDown();
                a.attendiEvento("ENTRA", 3, "la corsia veloce si è liberata ma l'abbonato 3 non entra");
                a.attendiEvento("ENTRA", 2, "l'occasionale 2 non entra dopo l'uscita dell'abbonato 3");
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 3, 2)), "in attesa l'occasionale 2 e poi l'abbonato 3: quando si libera la corsia veloce deve entrare prima l'abbonato, invece l'ordine di ingresso è " + ordine("ENTRA"));
                via0.countDown();
            }),
            scenario("abbonati in ordine di arrivo", a -> {
                Piscina p = new Piscina(1, 1, 1, 1);
                CountDownLatch via0 = occupa(a, p, 0, false, false, 0), via1 = occupa(a, p, 1, false, true, 1);
                for (int id = 2; id <= 4; id++) accoda(a, p, id, true, false);
                a.scuoti(p, "Cliente2");
                via0.countDown();
                a.attendiEventi("ENTRA", 5, "la corsia standard si libera ma non tutti gli abbonati in attesa entrano");
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 2, 3, 4)), "gli abbonati 2, 3, 4, arrivati in quest'ordine, sono entrati nell'ordine " + ordine("ENTRA").subList(2, 5));
                via1.countDown();
            }),
            scenario("due posti liberati insieme: entrano entrambi", a -> dueInsieme(a, false)),
            scenario("un posto standard e uno veloce liberati insieme: entrano entrambi", a -> dueInsieme(a, true)),
            rinvioIndefinito("abbonati senza sosta: l'occasionale prima o poi entra", "RICHIESTA", "ENTRA",
                avvisoRinvio("Gli abbonati che arrivano senza sosta passano sempre prima di un occasionale", true), a -> {
                    Piscina p = new Piscina(1, 1, 1, 1);
                    contorno(a, p, CONTORNO, true); // la veloce resta occupata: il posto conteso è uno
                    return (id, abbonato, via) -> {
                        int corsia = p.entra(id, abbonato, false);
                        via.await();
                        p.esci(id, corsia);
                    };
                }));
    }

    /** Il cliente entra subito nella corsia attesa e ne esce quando il latch si apre. */
    private static CountDownLatch occupa(Attori a, Piscina p, int id, boolean abbonato, boolean veloce, int attesa) {
        CountDownLatch via = new CountDownLatch(1);
        String chi = descrivi(id, abbonato, veloce);
        a.attore("Cliente" + id, () -> {
            int corsia = p.entra(id, abbonato, veloce);
            a.verifica(corsia == attesa, "entra ha restituito la corsia " + corsia + " per " + chi + ", doveva essere la " + attesa);
            via.await();
            p.esci(id, corsia);
        });
        a.attendiEvento("ENTRA", id, chi + " resta in attesa anche se la corsia " + attesa + " ha un posto libero");
        a.verifica(primo("ENTRA", id).dati()[0] == attesa, chi + " entra nella corsia " + primo("ENTRA", id).dati()[0] + ", doveva entrare nella " + attesa);
        return via;
    }

    /**
     * In attesa l'occasionale 2 (standard) e l'abbonato 3, a cui il 2 cede il passo; si liberano insieme due posti: due
     * standard, oppure uno standard e uno veloce, che è quello preferito dall'abbonato.
     */
    private static void dueInsieme(Attori a, boolean ancheVeloce) {
        for (boolean scossa : new boolean[] {true, false}) {
            Traccia.reset();
            Piscina p = new Piscina(1, 1, ancheVeloce ? 1 : 2, 1);
            contorno(a, p, 0, false);
            contorno(a, p, 1, ancheVeloce);
            if (!ancheVeloce) contorno(a, p, CONTORNO, true);
            CountDownLatch via = new CountDownLatch(1);
            Thread[] t = new Thread[4];
            for (int i = 2; i < 4; i++) {
                final int id = i;
                final boolean abbonato = id == 3, veloce = abbonato && ancheVeloce;
                t[id] = a.accoda("Cliente" + id, "RICHIESTA", "ENTRA", id, descrivi(id, abbonato, veloce) + " entra, ma le corsie sono piene", () -> {
                    int corsia = p.entra(id, abbonato, veloce);
                    via.await();
                    p.esci(id, corsia);
                });
            }
            if (scossa) a.scuoti(p, t[2]);
            // prima la veloce: un monitor che assegna subito il posto darebbe la standard all'abbonato, e il 2 attenderebbe a ragione
            a.insieme(p, () -> p.esci(1, ancheVeloce ? 1 : 0), () -> p.esci(0, 0));
            a.attendiEvento("ENTRA", 3, "si sono liberati due posti ma l'abbonato 3 non entra");
            a.attendiEvento("ENTRA", 2, "si sono liberati due posti: l'abbonato 3 ne ha preso uno e l'altro è libero, ma l'occasionale 2, che gli aveva ceduto il passo, resta in attesa (manca un notifyAll dopo l'ingresso" + (ancheVeloce ? " in una corsia veloce" : "") + "?)");
            via.countDown();
            a.attendiTerminati(5000);
        }
    }

    /** Un occasionale entra e, per ora, non esce. */
    private static void contorno(Attori a, Piscina p, int id, boolean veloce) {
        a.attore("Cliente" + id, () -> p.entra(id, false, veloce));
        a.attendiEvento("ENTRA", id, descrivi(id, false, veloce) + " resta in attesa anche se c'è posto");
    }

    private static void accoda(Attori a, Piscina p, int id, boolean abbonato, boolean veloce) {
        a.accoda("Cliente" + id, "RICHIESTA", "ENTRA", id, descrivi(id, abbonato, veloce) + " entra, ma per lui non c'è una corsia con posto", () ->
            p.esci(id, p.entra(id, abbonato, veloce)));
    }

    private static String descrivi(int id, boolean abbonato, boolean veloce) {
        return (abbonato ? "l'abbonato " : "l'occasionale ") + id + " (corsia " + tipo(veloce) + ")";
    }
}
