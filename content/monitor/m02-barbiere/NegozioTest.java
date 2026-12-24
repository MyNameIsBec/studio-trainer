import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m02: divano, barbieri e cassa mai oltre la capacità; ogni cliente si siede, viene tagliato e poi paga.
 * Il posto sul divano conta come libero dal TAGLIO: chi lo libera più tardi (a FINE_TAGLIO) resta corretto.
 */
public class NegozioTest extends Harness {
    private static final int POSTI = 4, BARBIERI = 3, CLIENTI = 21, GIRI = 3;

    public static void main(String[] args) {
        new NegozioTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Negozio";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Negozio n = new Negozio(POSTI, BARBIERI);
        for (int i = 0; i < BARBIERI; i++) {
            final int b = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Barbiere" + b, () -> {
                // quote fisse: in tutto tanti tagli quanti sono i clienti
                for (int k = 0; k < CLIENTI * GIRI / BARBIERI; k++) {
                    int id = n.prossimoCliente(b);
                    Attori.pausa(r, 3);
                    n.fineTaglio(b, id);
                }
            });
        }
        for (int i = 0; i < CLIENTI; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < GIRI; k++) {
                    int id = t * GIRI + k;
                    Attori.pausa(r, 3);
                    n.entra(id);
                    n.attendiTaglio(id);
                    n.paga(id);
                    Attori.pausa(r, 1);
                    n.finePagamento(id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        List<Integer> inPiedi = new ArrayList<>();
        Set<Integer> seduti = new HashSet<>(), inTaglio = new HashSet<>(), tagliati = new HashSet<>();
        Integer inCassa = null;
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "ARRIVA" -> inPiedi.add(id);
                case "SIEDE" -> {
                    String s = scavalcamento(inPiedi, id, POSTI - seduti.size());
                    if (s != null) v.add(violazione(e, "ci si siede in ordine di arrivo: il cliente " + s));
                    seduti.add(id);
                    if (seduti.size() > POSTI) v.add(violazione(e, "il cliente " + id + " si siede sul divano pieno: " + seduti.size() + " clienti per " + POSTI + " posti"));
                }
                case "TAGLIO" -> {
                    if (!seduti.remove(id)) v.add(violazione(e, "inizia il taglio del cliente " + id + ", che non è sul divano"));
                    inTaglio.add(id);
                    if (inTaglio.size() > BARBIERI) v.add(violazione(e, inTaglio.size() + " tagli in corso con " + BARBIERI + " barbieri"));
                }
                case "FINE_TAGLIO" -> {
                    if (!inTaglio.remove(id)) v.add(violazione(e, "finisce il taglio del cliente " + id + ", che non era in corso"));
                    tagliati.add(id);
                }
                case "PAGA" -> {
                    if (!tagliati.contains(id)) v.add(violazione(e, "il cliente " + id + " paga prima della fine del suo taglio"));
                    if (inCassa != null) v.add(violazione(e, "il cliente " + id + " paga mentre la cassa è occupata dal cliente " + inCassa));
                    inCassa = id;
                }
                case "FINE_PAGA" -> inCassa = null;
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("il barbiere attende un cliente, il cliente attende la fine del taglio", a -> {
                Negozio n = new Negozio(2, 1);
                CountDownLatch forbici = new CountDownLatch(1);
                Thread barbiere = a.attore("Barbiere0", () -> {
                    int id = n.prossimoCliente(0);
                    a.verifica(id == 0, "prossimoCliente ha restituito " + id + " invece del cliente 0, l'unico sul divano");
                    forbici.await();
                    n.fineTaglio(0, id);
                });
                a.restaInAttesa(barbiere, "TAGLIO", 0, "il barbiere inizia un taglio senza nessun cliente sul divano");
                Thread cliente = a.attore("Cliente0", () -> visita(n, 0));
                a.attendiEvento("TAGLIO", 0, "il barbiere in attesa non viene svegliato dal cliente che si siede");
                a.restaInAttesa(cliente, "PAGA", 0, "il cliente 0 paga mentre il suo taglio è ancora in corso");
                forbici.countDown();
                a.attendiEvento("PAGA", 0, "il cliente 0 non riparte dopo la fine del suo taglio");
            }),
            scenario("ordine di arrivo: divano e taglio sono FIFO", a -> {
                Negozio n = new Negozio(2, 1);
                CountDownLatch barbiere = new CountDownLatch(1);
                for (int i = 0; i < 5; i++) {
                    final int id = i;
                    if (id < 2) {
                        a.attore("Cliente" + id, () -> {
                            n.entra(id);
                            barbiere.await(); // così in attesa nel monitor c'è solo chi è in piedi
                            n.attendiTaglio(id);
                            n.paga(id);
                            n.finePagamento(id);
                        });
                        a.attendiEvento("SIEDE", id, "il cliente " + id + " non si siede con un posto libero sul divano");
                    } else {
                        a.accoda("Cliente" + id, "ARRIVA", "SIEDE", id, "il cliente " + id + " si siede con il divano pieno", () -> visita(n, id));
                    }
                }
                a.scuoti(n, "Cliente2");
                barbiere.countDown();
                a.attore("Barbiere0", () -> {
                    for (int k = 0; k < 5; k++) {
                        n.fineTaglio(0, n.prossimoCliente(0));
                        // Un posto alla volta: con due assegnati insieme si può svegliare prima il secondo, ed è corretto.
                        if (k < 3) a.attendiEventi("SIEDE", k + 3, "un posto del divano si è liberato ma nessun cliente in piedi si siede");
                    }
                });
                a.attendiTerminati(5000);
                List<Integer> attesi = List.of(0, 1, 2, 3, 4);
                a.verifica(ordine("SIEDE").equals(attesi), "i clienti sono arrivati nell'ordine " + attesi + " ma si sono seduti nell'ordine " + ordine("SIEDE"));
                a.verifica(ordine("TAGLIO").equals(attesi), "i clienti si sono seduti nell'ordine " + attesi + " ma sono stati chiamati per il taglio nell'ordine " + ordine("TAGLIO"));
            }),
            scenario("la cassa serve un cliente alla volta", a -> {
                Negozio n = new Negozio(2, 1);
                CountDownLatch cassa = new CountDownLatch(1), tocca1 = new CountDownLatch(1);
                a.attore("Cliente0", () -> {
                    n.entra(0);
                    n.attendiTaglio(0);
                    n.paga(0);
                    cassa.await();
                    n.finePagamento(0);
                });
                Thread uno = a.attore("Cliente1", () -> {
                    n.entra(1);
                    n.attendiTaglio(1);
                    tocca1.await();
                    n.paga(1);
                    n.finePagamento(1);
                });
                a.attore("Barbiere0", () -> {
                    for (int k = 0; k < 2; k++) n.fineTaglio(0, n.prossimoCliente(0));
                });
                a.attendiEvento("PAGA", 0, "il cliente 0 non riesce a pagare con la cassa libera");
                a.attendiEvento("FINE_TAGLIO", 1, "il cliente 1 non viene tagliato");
                tocca1.countDown();
                a.restaInAttesa(uno, "PAGA", 1, "il cliente 1 paga mentre la cassa è occupata dal cliente 0");
                cassa.countDown();
                a.attendiEvento("PAGA", 1, "il cliente 1 non paga dopo che la cassa si è liberata");
            }));
    }

    private static void visita(Negozio n, int id) throws InterruptedException {
        n.entra(id);
        n.attendiTaglio(id);
        n.paga(id);
        n.finePagamento(id);
    }
}
