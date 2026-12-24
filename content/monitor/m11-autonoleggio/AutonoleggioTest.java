/** Harness di m11: regole e scenari sono in {@link HarnessAutonoleggio}, comuni a m12. */
public class AutonoleggioTest extends HarnessAutonoleggio {
    public static void main(String[] args) {
        new AutonoleggioTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Autonoleggio";
    }

    @Override
    protected boolean riconsegnaAlloSportello() {
        return false;
    }

    @Override
    protected Ufficio crea(int sportelli, int mA, int mB) {
        Autonoleggio m = new Autonoleggio(sportelli, mA, mB);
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
            public void riconsegna(int id, char categoria) {
                m.riconsegna(id, categoria);
            }

            @Override
            public Object monitor() {
                return m;
            }
        };
    }
}
