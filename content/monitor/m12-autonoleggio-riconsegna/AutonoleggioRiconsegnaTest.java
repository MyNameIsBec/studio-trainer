import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;

/** Harness di m12: quelle comuni a m11 ({@link HarnessAutonoleggio}) e la riconsegna allo sportello. */
public class AutonoleggioRiconsegnaTest extends HarnessAutonoleggio {
    public static void main(String[] args) {
        new AutonoleggioRiconsegnaTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "AutonoleggioRiconsegna";
    }

    @Override
    protected boolean riconsegnaAlloSportello() {
        return true;
    }

    @Override
    protected Ufficio crea(int sportelli, int mA, int mB) {
        AutonoleggioRiconsegna m = new AutonoleggioRiconsegna(sportelli, mA, mB);
        return new Ufficio() {
            @Override
            public char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
                return m.noleggia(id, premium, passeggeri);
            }

            @Override
            public void lasciaSportello(int id) {
                m.lasciaSportello(id);
            }

            @Override
            public void riconsegna(int id, char categoria) throws InterruptedException {
                m.riconsegna(id, categoria);
            }

            @Override
            public Object monitor() {
                return m;
            }
        };
    }

    @Override
    protected List<Scenario> scenari() {
        List<Scenario> s = new ArrayList<>();
        s.add(
            scenario("veicoli finiti: la riconsegna avviene anche con un noleggio in attesa", a -> {
                Ufficio u = crea(1, 1, 1);
                CountDownLatch via0 = noleggia(a, u, 0, 3, 'B');
                accoda(a, u, 1, false, 3, "i veicoli B sono finiti");
                via0.countDown();
                a.attendiEvento("RICONSEGNA", 0, "deadlock: lo standard 1 attende un veicolo B tenendo l'unico sportello, e il cliente 0 non può riconsegnare proprio quel veicolo");
                a.attendiEvento("NOLEGGIO", 1, "il veicolo B è tornato ma lo standard 1 non lo riceve");
            }));
        s.addAll(super.scenari());
        s.add(
            scenario("allo sportello la riconsegna passa prima del noleggio", a -> {
                Ufficio u = crea(1, 1, 2);
                CountDownLatch via0 = new CountDownLatch(1), lascia = new CountDownLatch(1), via1 = new CountDownLatch(1);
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
                    via1.await(); // una riconsegna subito dopo coprirebbe un risveglio mancante
                    u.riconsegna(1, cat);
                });
                a.attendiEvento("NOLEGGIO", 1, "lo standard 1 non noleggia con sportello e veicolo A liberi");
                accoda(a, u, 2, false, 3, "l'unico sportello è occupato dal cliente 1");
                via0.countDown();
                a.attendiEvento("RICHIESTA_RICONSEGNA", 0, "il cliente 0 non registra RICHIESTA_RICONSEGNA");
                a.restaInAttesa(zero, "RICONSEGNA", 0, "il cliente 0 riconsegna mentre l'unico sportello è occupato dal cliente 1");
                lascia.countDown();
                a.attendiEvento("RICONSEGNA", 0, "lo sportello si è liberato ma il cliente 0 non riesce a riconsegnare: lasciaSportello sveglia anche chi riconsegna?");
                a.attendiEvento("NOLEGGIO", 2, "lo standard 2 non noleggia dopo la riconsegna, con sportello e veicolo B liberi");
                a.verifica(primo("RICONSEGNA", 0).seq() < primo("NOLEGGIO", 2).seq(), "in attesa dello sportello il noleggio 2 e poi la riconsegna 0: deve passare prima la riconsegna");
                via1.countDown();
            }));
        return s;
    }
}
