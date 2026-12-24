import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Parte comune di m11 e m12: sportelli e veicoli mai oltre la disponibilità, categorie ammesse, FIFO tra gli standard
 * della stessa categoria. Le precedenze si verificano solo negli scenari, in cui sportelli e veicoli sono occupati da
 * noleggi di clienti standard: aging e quote restano corretti.
 */
abstract class HarnessAutonoleggio extends Harness {
    private static final int SPORTELLI = 2, MA = 3, MB = 4;
    private static final int A = 0, B = 1;

    /** Il monitor dello studente, visto allo stesso modo nei due esercizi. */
    protected interface Ufficio {
        char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException;

        void lasciaSportello(int id);

        void riconsegna(int id, char categoria) throws InterruptedException;

        /** L'oggetto su cui attendono i thread. */
        Object monitor();
    }

    protected abstract Ufficio crea(int sportelli, int mA, int mB);

    /** Se anche la riconsegna ha bisogno di uno sportello (m12). */
    protected abstract boolean riconsegnaAlloSportello();

    @Override
    protected void stress(Random rnd, Attori attori) {
        Ufficio u = crea(SPORTELLI, MA, MB);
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
                    if (riconsegnaAlloSportello() && sportelli >= SPORTELLI) v.add(violazione(e, "il cliente " + id + " riconsegna senza uno sportello libero: " + sportelli + " in uso su " + SPORTELLI));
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
    protected List<Scenario> scenari() {
        return List.of(
            scenario("il premium in attesa passa prima dello standard", a -> {
                Ufficio u = crea(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 5, 'A'), via1 = noleggia(a, u, 1, 3, 'B');
                accoda(a, u, 2, false, 3, "i veicoli B sono finiti");
                accoda(a, u, 3, true, 3, "i veicoli sono finiti");
                via1.countDown();
                a.attendiEvento("NOLEGGIO", 3, "è tornato un veicolo B ma il premium 3 in attesa non lo riceve");
                a.attendiEvento("NOLEGGIO", 2, "lo standard 2 non riceve il veicolo B riconsegnato dal premium 3");
                a.verifica(ordine("NOLEGGIO").equals(List.of(0, 1, 3, 2)), "in attesa di un veicolo B lo standard 2 e poi il premium 3: deve averlo prima il premium, invece l'ordine dei noleggi è " + ordine("NOLEGGIO"));
                via0.countDown();
            }),
            scenario("il premium passa prima anche sui veicoli A", a -> {
                Ufficio u = crea(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 5, 'A'), via1 = noleggia(a, u, 1, 3, 'B');
                accoda(a, u, 2, false, 5, "i veicoli A sono finiti");
                accoda(a, u, 3, true, 5, "i veicoli A sono finiti");
                via0.countDown();
                a.attendiEvento("NOLEGGIO", 3, "è tornato un veicolo A ma il premium 3 in attesa non lo riceve");
                a.attendiEvento("NOLEGGIO", 2, "lo standard 2 non riceve il veicolo A riconsegnato dal premium 3");
                a.verifica(ordine("NOLEGGIO").equals(List.of(0, 1, 3, 2)), "in attesa di un veicolo A lo standard 2 e poi il premium 3: deve averlo prima il premium, invece l'ordine dei noleggi è " + ordine("NOLEGGIO"));
                via1.countDown();
            }),
            scenario("al premium si offre la classe superiore, allo standard no", a -> {
                Ufficio u = crea(2, 1, 1);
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
                Ufficio u = crea(1, 1, 1);
                a.attore("Cliente0", () -> {
                    char cat = u.noleggia(0, true, 2);
                    a.verifica(cat == 'B', "con A e B disponibili il premium 0 (2 passeggeri) riceve " + cat + " invece di B, il veicolo più adatto");
                    u.lasciaSportello(0);
                    u.riconsegna(0, cat);
                });
                a.attendiEvento("NOLEGGIO", 0, "il premium 0 non riceve un veicolo anche se sportello e veicoli sono liberi");
            }),
            scenario("5 o 6 passeggeri: si attende un veicolo A", a -> {
                Ufficio u = crea(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 5, 'A');
                accoda(a, u, 1, false, 5, "i veicoli A sono finiti e un B porta al massimo 4 passeggeri");
                accoda(a, u, 2, true, 6, "i veicoli A sono finiti e un B porta al massimo 4 passeggeri");
                via0.countDown();
            }),
            scenario("chi attende un veicolo non tiene lo sportello", a -> {
                Ufficio u = crea(1, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 3, 'B');
                accoda(a, u, 1, false, 3, "i veicoli B sono finiti");
                a.attore("Cliente2", () -> noleggio(u, 2, false, 5));
                a.attendiEvento("NOLEGGIO", 2, "lo sportello è libero e c'è un veicolo A, ma lo standard 2 (5 passeggeri) resta in attesa: lo standard 1, che aspetta un veicolo B, tiene occupato lo sportello o blocca la lista A");
                via0.countDown();
            }),
            scenario("sportello occupato: si attende anche se c'è un veicolo", a -> {
                Ufficio u = crea(1, 1, 1);
                CountDownLatch lascia = new CountDownLatch(1), via = new CountDownLatch(1);
                a.attore("Cliente0", () -> {
                    char cat = u.noleggia(0, false, 5);
                    lascia.await();
                    u.lasciaSportello(0);
                    via.await(); // una riconsegna subito dopo coprirebbe un risveglio mancante
                    u.riconsegna(0, cat);
                });
                a.attendiEvento("NOLEGGIO", 0, "lo standard 0 non noleggia con sportello e veicolo liberi");
                accoda(a, u, 1, false, 3, "l'unico sportello è occupato dal cliente 0");
                lascia.countDown();
                a.attendiEvento("NOLEGGIO", 1, "lo sportello si è liberato e c'è un veicolo B, ma lo standard 1 resta in attesa: lasciaSportello non lo sveglia?");
                via.countDown();
            }),
            scenario("standard in ordine di arrivo", a -> {
                Ufficio u = crea(2, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 3, 'B');
                for (int id = 1; id <= 3; id++) accoda(a, u, id, false, 3, "i veicoli B sono finiti");
                a.scuoti(u.monitor(), "Cliente1");
                via0.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("NOLEGGIO").equals(List.of(0, 1, 2, 3)), "gli standard 1, 2, 3 in attesa di un veicolo B, arrivati in quest'ordine, l'hanno ricevuto nell'ordine " + ordine("NOLEGGIO").subList(1, 4));
            }),
            scenario("due veicoli tornati insieme: noleggiano entrambi", a -> {
                for (boolean scossa : new boolean[] {true, false}) {
                    Traccia.reset();
                    Ufficio u = crea(2, 1, 2);
                    contorno(a, u, CONTORNO, 5);
                    contorno(a, u, 0, 3);
                    contorno(a, u, 1, 3);
                    CountDownLatch via = new CountDownLatch(1);
                    Thread[] t = new Thread[4];
                    for (int i = 2; i < 4; i++) {
                        final int id = i;
                        t[id] = a.accoda("Cliente" + id, "RICHIESTA", "NOLEGGIO", id, (id == 3 ? "il premium " : "lo standard ") + id + " (3 passeggeri) noleggia, ma i veicoli sono finiti", () -> {
                            char cat = u.noleggia(id, id == 3, 3);
                            via.await();
                            u.lasciaSportello(id);
                            u.riconsegna(id, cat);
                        });
                    }
                    if (scossa) a.scuoti(u.monitor(), t[2]);
                    a.insieme(u.monitor(), () -> u.riconsegna(0, 'B'), () -> u.riconsegna(1, 'B'));
                    a.attendiEvento("NOLEGGIO", 3, "sono tornati due veicoli B ma il premium 3 non ne riceve uno");
                    a.attendiEvento("NOLEGGIO", 2, "sono tornati due veicoli B: uno va al premium 3 e l'altro è libero, come uno sportello, ma lo standard 2, che gli aveva ceduto il passo, resta in attesa (manca un notifyAll dopo il noleggio?)");
                    via.countDown();
                    a.attendiTerminati(5000);
                }
            }),
            rinvioIndefinito("premium senza sosta: lo standard prima o poi noleggia", "RICHIESTA", "NOLEGGIO",
                avvisoRinvio("I premium che arrivano senza sosta passano sempre prima di uno standard", true), a -> {
                    Ufficio u = crea(2, 1, 1);
                    contorno(a, u, CONTORNO, 5); // il veicolo A resta fuori: quello conteso è uno
                    return (id, premium, via) -> {
                        char cat = u.noleggia(id, premium, 3);
                        u.lasciaSportello(id);
                        via.await();
                        u.riconsegna(id, cat);
                    };
                }));
    }

    /** Uno standard noleggia, lascia lo sportello e, per ora, tiene il veicolo. */
    private static void contorno(Attori a, Ufficio u, int id, int passeggeri) {
        a.attore("Cliente" + id, () -> {
            u.noleggia(id, false, passeggeri);
            u.lasciaSportello(id);
        });
        a.attendiEvento("LASCIA", id, "lo standard " + id + " (" + passeggeri + " passeggeri) non noleggia anche se sportello e veicolo sono liberi");
    }

    private static void noleggio(Ufficio u, int id, boolean premium, int passeggeri) throws InterruptedException {
        char cat = u.noleggia(id, premium, passeggeri);
        u.lasciaSportello(id);
        u.riconsegna(id, cat);
    }

    /** Uno standard noleggia subito, lascia lo sportello e riconsegna il veicolo quando il latch si apre. */
    protected static CountDownLatch noleggia(Attori a, Ufficio u, int id, int passeggeri, char attesa) {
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

    protected static void accoda(Attori a, Ufficio u, int id, boolean premium, int passeggeri, String perche) {
        a.accoda("Cliente" + id, "RICHIESTA", "NOLEGGIO", id, (premium ? "il premium " : "lo standard ") + id + " (" + passeggeri + " passeggeri) noleggia, ma " + perche,
            () -> noleggio(u, id, premium, passeggeri));
    }
}
