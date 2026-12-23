import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m12: sportelli e veicoli mai oltre la disponibilità, categorie ammesse, FIFO tra gli standard della
 * stessa categoria. Le precedenze (riconsegne sui noleggi, premium sugli standard) si verificano solo negli scenari, in cui sportelli e
 * veicoli sono occupati da noleggi di clienti standard: aging e quote restano corretti.
 */
public class AutonoleggioRiconsegnaTest extends Harness {
    private static final int SPORTELLI = 2, MA = 3, MB = 4;
    private static final int A = 0, B = 1;

    public static void main(String[] args) {
        new AutonoleggioRiconsegnaTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "AutonoleggioRiconsegna";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(SPORTELLI, MA, MB);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    Attori.pausa(r, 3);
                    char cat = u.noleggia(id, r.nextInt(3) == 0, 1 + r.nextInt(6));
                    Attori.pausa(r, 1);
                    u.lasciaSportello(id);
                    Attori.pausa(r, 3);
                    u.riconsegna(id, cat);
                }
            });
        }
    }

    private static final class Cliente {
        final boolean premium;
        final int passeggeri;
        /** In ogni istante dalla richiesta c'era una B anche per tutti gli altri che potevano prenderla. */
        boolean sempreB = true;

        Cliente(boolean premium, int passeggeri) {
            this.premium = premium;
            this.passeggeri = passeggeri;
        }

        int adatta() {
            return passeggeri > 4 ? A : B;
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, Cliente> attesa = new HashMap<>();
        List<List<Integer>> standard = List.of(new ArrayList<>(), new ArrayList<>());
        Map<Integer, Integer> noleggi = new HashMap<>(); // id → categoria
        int sportelli = 0;
        int[] fuori = new int[2], totale = {MA, MB};
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "RICHIESTA" -> {
                    Cliente c = new Cliente(e.dati()[0] == 1, e.dati()[1]);
                    attesa.put(id, c);
                    if (!c.premium) standard.get(c.adatta()).add(id);
                }
                case "NOLEGGIO" -> {
                    int cat = e.dati()[0];
                    Cliente c = attesa.remove(id);
                    if (c == null) continue;
                    String chi = (c.premium ? "il premium " : "lo standard ") + id + " (" + c.passeggeri + " passeggeri)";
                    if (c.passeggeri > 4 && cat == B) v.add(violazione(e, chi + " riceve un veicolo B, che porta al massimo 4 passeggeri"));
                    if (!c.premium && c.passeggeri <= 4 && cat == A) v.add(violazione(e, chi + " riceve un veicolo A: la classe superiore è offerta solo ai premium"));
                    if (c.premium && c.passeggeri <= 4 && cat == A && c.sempreB) v.add(violazione(e, chi + " riceve un veicolo A, ma ce n'era uno B, più adatto, disponibile"));
                    if (!c.premium) {
                        String s = scavalcamento(standard.get(c.adatta()), id, Math.min(SPORTELLI - sportelli, totale[c.adatta()] - fuori[c.adatta()]));
                        if (s != null) v.add(violazione(e, "FIFO tra gli standard in attesa di un veicolo " + nome(c.adatta()) + ": il cliente " + s));
                    }
                    noleggi.put(id, cat);
                    if (++sportelli > SPORTELLI) v.add(violazione(e, chi + " noleggia senza uno sportello libero: " + sportelli + " in uso su " + SPORTELLI));
                    if (++fuori[cat] > totale[cat]) v.add(violazione(e, chi + " riceve un veicolo " + nome(cat) + " che non c'è: " + fuori[cat] + " fuori su " + totale[cat]));
                }
                case "LASCIA" -> sportelli--;
                case "RICONSEGNA" -> {
                    int cat = e.dati()[0];
                    Integer mio = noleggi.remove(id);
                    if (mio == null || mio != cat) v.add(violazione(e, "il cliente " + id + " riconsegna un veicolo " + nome(cat) + (mio == null ? " che non ha" : " ma aveva un veicolo " + nome(mio) + " (noleggia deve restituire la categoria dell'evento NOLEGGIO)")));
                    fuori[cat]--;
                    if (sportelli >= SPORTELLI) v.add(violazione(e, "il cliente " + id + " riconsegna senza uno sportello libero: " + sportelli + " in uso su " + SPORTELLI));
                }
                default -> { }
            }
            for (Cliente c : attesa.values()) {
                if (!c.premium || c.passeggeri > 4) continue;
                long altri = attesa.values().stream().filter(x -> x != c && x.passeggeri <= 4).count();
                if (MB - fuori[B] <= altri) c.sempreB = false;
            }
        }
        return v;
    }

    private static String nome(int categoria) {
        return categoria == A ? "A" : "B";
    }

    @Override
    protected List<String> avvisi(List<Traccia.Evento> eventi) {
        List<String> a = new ArrayList<>(possibileStarvation(eventi, "cliente che noleggia", "RICHIESTA", "NOLEGGIO"));
        a.addAll(possibileStarvation(eventi, "cliente che riconsegna", "RICHIESTA_RICONSEGNA", "RICONSEGNA"));
        return a;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("allo sportello la riconsegna passa prima del noleggio", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(1, 1, 2);
                CountDownLatch via0 = new CountDownLatch(1), lascia = new CountDownLatch(1);
                Thread zero = a.attore("Cliente0", () -> {
                    char cat = u.noleggia(0, false, 3);
                    u.lasciaSportello(0);
                    via0.await();
                    u.riconsegna(0, cat);
                });
                a.attendiEvento("LASCIA", 0, "lo standard 0 non noleggia con sportello e veicoli liberi");
                a.attore("Cliente1", () -> {
                    char cat = u.noleggia(1, false, 5);
                    lascia.await();
                    u.lasciaSportello(1);
                    u.riconsegna(1, cat);
                });
                a.attendiEvento("NOLEGGIO", 1, "lo standard 1 non noleggia con sportello e veicolo A liberi");
                accoda(a, u, 2, false, 3, "l'unico sportello è occupato dal cliente 1");
                via0.countDown();
                a.attendiEvento("RICHIESTA_RICONSEGNA", 0, "il cliente 0 non registra RICHIESTA_RICONSEGNA");
                a.restaInAttesa(zero, "RICONSEGNA", 0, "il cliente 0 riconsegna mentre l'unico sportello è occupato dal cliente 1");
                lascia.countDown();
                a.attendiEvento("RICONSEGNA", 0, "lo sportello si è liberato ma il cliente 0 non riesce a riconsegnare");
                a.attendiEvento("NOLEGGIO", 2, "lo standard 2 non noleggia dopo la riconsegna, con sportello e veicolo B liberi");
                a.verifica(primo("RICONSEGNA", 0).seq() < primo("NOLEGGIO", 2).seq(), "in attesa dello sportello il noleggio 2 e poi la riconsegna 0: deve passare prima la riconsegna");
            }),
            scenario("veicoli finiti: la riconsegna avviene anche con un noleggio in attesa", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(1, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 3, 'B');
                accoda(a, u, 1, false, 3, "i veicoli B sono finiti");
                via0.countDown();
                a.attendiEvento("RICONSEGNA", 0, "deadlock: lo standard 1 attende un veicolo B tenendo l'unico sportello, e il cliente 0 non può riconsegnare proprio quel veicolo");
                a.attendiEvento("NOLEGGIO", 1, "il veicolo B è tornato ma lo standard 1 non lo riceve");
            }),
            scenario("il premium in attesa passa prima dello standard", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 5, 'A'), via1 = noleggia(a, u, 1, 3, 'B');
                accoda(a, u, 2, false, 3, "i veicoli B sono finiti");
                accoda(a, u, 3, true, 3, "i veicoli sono finiti");
                via1.countDown();
                a.attendiEvento("NOLEGGIO", 3, "è tornato un veicolo B ma il premium 3 in attesa non lo riceve");
                a.attendiEvento("NOLEGGIO", 2, "lo standard 2 non riceve il veicolo B riconsegnato dal premium 3");
                a.verifica(ordine("NOLEGGIO").equals(List.of(0, 1, 3, 2)), "in attesa di un veicolo B lo standard 2 e poi il premium 3: deve averlo prima il premium, invece l'ordine dei noleggi è " + ordine("NOLEGGIO"));
                via0.countDown();
            }),
            scenario("al premium si offre la classe superiore, allo standard no", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 5, 'A'), via1 = noleggia(a, u, 1, 3, 'B');
                accoda(a, u, 2, false, 2, "i veicoli B sono finiti");
                accoda(a, u, 3, true, 2, "i veicoli sono finiti");
                via0.countDown();
                Traccia.Evento e = a.attendiEvento("NOLEGGIO", 3, "è tornato un veicolo A e le B sono finite: il premium 3 (2 passeggeri) deve ricevere la classe superiore, invece resta in attesa");
                a.verifica(e.dati()[0] == A, "il premium 3 riceve un veicolo B, ma sono tutti fuori");
                a.verifica(primo("NOLEGGIO", 2) == null, "lo standard 2 (2 passeggeri) riceve un veicolo con le B finite: la classe superiore è solo per i premium");
                via1.countDown();
            }),
            scenario("il veicolo più adatto prima di quello superiore", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(1, 1, 1);
                a.attore("Cliente0", () -> {
                    char cat = u.noleggia(0, true, 2);
                    a.verifica(cat == 'B', "con A e B disponibili il premium 0 (2 passeggeri) riceve " + cat + " invece di B, il veicolo più adatto");
                    u.lasciaSportello(0);
                    u.riconsegna(0, cat);
                });
                a.attendiEvento("NOLEGGIO", 0, "il premium 0 non riceve un veicolo anche se sportello e veicoli sono liberi");
            }),
            scenario("chi attende un veicolo non tiene lo sportello", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(1, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 3, 'B');
                accoda(a, u, 1, false, 3, "i veicoli B sono finiti");
                a.attore("Cliente2", () -> noleggio(u, 2, false, 5));
                a.attendiEvento("NOLEGGIO", 2, "lo sportello è libero e c'è un veicolo A, ma lo standard 2 (5 passeggeri) resta in attesa: lo standard 1, che aspetta un veicolo B, tiene occupato lo sportello o blocca la lista A");
                via0.countDown();
            }),
            scenario("sportello occupato: si attende anche se c'è un veicolo", a -> {
                AutonoleggioRiconsegna u = new AutonoleggioRiconsegna(1, 1, 1);
                CountDownLatch lascia = new CountDownLatch(1);
                a.attore("Cliente0", () -> {
                    char cat = u.noleggia(0, false, 5);
                    lascia.await();
                    u.lasciaSportello(0);
                    u.riconsegna(0, cat);
                });
                a.attendiEvento("NOLEGGIO", 0, "lo standard 0 non noleggia con sportello e veicolo liberi");
                accoda(a, u, 1, false, 3, "l'unico sportello è occupato dal cliente 0");
                lascia.countDown();
                a.attendiEvento("NOLEGGIO", 1, "lo sportello si è liberato e c'è un veicolo B, ma lo standard 1 resta in attesa");
            }));
    }

    private static void noleggio(AutonoleggioRiconsegna u, int id, boolean premium, int passeggeri) throws InterruptedException {
        char cat = u.noleggia(id, premium, passeggeri);
        u.lasciaSportello(id);
        u.riconsegna(id, cat);
    }

    /** Uno standard noleggia subito, lascia lo sportello e riconsegna il veicolo quando il latch si apre. */
    private static CountDownLatch noleggia(Attori a, AutonoleggioRiconsegna u, int id, int passeggeri, char attesa) {
        CountDownLatch via = new CountDownLatch(1);
        a.attore("Cliente" + id, () -> {
            char cat = u.noleggia(id, false, passeggeri);
            a.verifica(cat == attesa, "noleggia ha restituito '" + cat + "' invece di '" + attesa + "' allo standard " + id + " (" + passeggeri + " passeggeri)");
            u.lasciaSportello(id);
            via.await();
            u.riconsegna(id, cat);
        });
        a.attendiEvento("LASCIA", id, "lo standard " + id + " (" + passeggeri + " passeggeri) non noleggia anche se sportello e veicolo sono liberi");
        return via;
    }

    private static void accoda(Attori a, AutonoleggioRiconsegna u, int id, boolean premium, int passeggeri, String perche) {
        a.accoda("Cliente" + id, "RICHIESTA", "NOLEGGIO", id, (premium ? "il premium " : "lo standard ") + id + " (" + passeggeri + " passeggeri) noleggia, ma " + perche,
            () -> noleggio(u, id, premium, passeggeri));
    }
}
