import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m13: un treno alla volta sul tratto, FIFO tra treni della stessa classe (direzione, binario, categoria).
 * Le precedenze tra classi si verificano solo negli scenari, che partono con il tratto occupato da un NORD-2-B (la
 * classe meno prioritaria): una soluzione con aging o quota resta corretta.
 */
public class ScambioTest extends Harness {
    private static final int SUD = 0, NORD = 1;

    public static void main(String[] args) {
        new ScambioTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Scambio";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Scambio s = new Scambio();
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Treno" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    Attori.pausa(r, 3);
                    s.entra(r.nextInt(2), 1 + r.nextInt(2), r.nextBoolean() ? 'A' : 'B', id);
                    Attori.pausa(r, 3);
                    s.esci(id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, String> classe = new HashMap<>();
        Map<String, List<Integer>> attesa = new HashMap<>();
        Integer sulTratto = null;
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "ARRIVA" -> {
                    String c = classe(e.dati()[0], e.dati()[1], e.dati()[2]);
                    classe.put(id, c);
                    attesa.computeIfAbsent(c, x -> new ArrayList<>()).add(id);
                }
                case "ENTRA" -> {
                    if (sulTratto != null) v.add(violazione(e, "il treno " + id + " entra mentre sul tratto c'è il treno " + sulTratto));
                    sulTratto = id;
                    String s = scavalcamento(attesa.getOrDefault(classe.get(id), new ArrayList<>()), id, 1);
                    if (s != null) v.add(violazione(e, "FIFO tra i treni " + classe.get(id) + ": il treno " + s));
                }
                case "ESCE" -> {
                    if (sulTratto == null || sulTratto != id) v.add(violazione(e, "il treno " + id + " esce ma non è sul tratto"));
                    sulTratto = null;
                }
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            coppia("SUD prima di NORD", NORD, 1, 'A', SUD, 1, 'A'),
            coppia("binario 1 prima del binario 2", SUD, 2, 'A', SUD, 1, 'A'),
            coppia("categoria A prima della B", SUD, 1, 'B', SUD, 1, 'A'),
            coppia("la direzione conta più del binario e della categoria", NORD, 1, 'A', SUD, 2, 'B'),
            coppia("il binario conta più della categoria", SUD, 2, 'A', SUD, 1, 'B'),
            scenario("treni della stessa classe in ordine di arrivo", a -> {
                Scambio s = new Scambio();
                CountDownLatch via = occupa(a, s);
                for (int id = 1; id <= 3; id++) accoda(a, s, id, SUD, 1, 'A');
                a.scuoti(s, "Treno1");
                via.countDown();
                a.attendiTerminati(5000);
                a.verifica(ordine("ENTRA").equals(List.of(0, 1, 2, 3)),
                    "tre treni SUD-1-A arrivati nell'ordine 1, 2, 3 sono entrati nell'ordine " + ordine("ENTRA").subList(1, 4));
            }),
            rinvioIndefinito("treni prioritari senza sosta: quello di classe più bassa prima o poi passa", "ARRIVA", "ENTRA",
                avvisoRinvio("I treni SUD-1-A che arrivano senza sosta passano sempre prima di un SUD-1-B", true), a -> {
                    Scambio s = new Scambio();
                    // due classi vicine: un aging che sale di una classe alla volta non deve sembrare una precedenza rigida
                    return (id, prioritario, via) -> {
                        s.entra(SUD, 1, prioritario ? 'A' : 'B', id);
                        via.await();
                        s.esci(id);
                    };
                }));
    }

    /** Tratto occupato da un NORD-2-B; arrivano il treno 1 e poi il treno 2, che ha la precedenza. */
    private static Scenario coppia(String nome, int d1, int b1, char c1, int d2, int b2, char c2) {
        return scenario(nome, a -> {
            Scambio s = new Scambio();
            CountDownLatch via = occupa(a, s);
            accoda(a, s, 1, d1, b1, c1);
            accoda(a, s, 2, d2, b2, c2);
            via.countDown();
            a.attendiTerminati(5000);
            String uno = classe(d1, b1, c1 == 'A' ? 0 : 1), due = classe(d2, b2, c2 == 'A' ? 0 : 1);
            a.verifica(ordine("ENTRA").equals(List.of(0, 2, 1)), "in attesa il treno 1 (" + uno + ") e poi il treno 2 (" + due
                + "): quando il tratto si libera deve entrare prima il 2, ma l'ordine di ingresso è " + ordine("ENTRA"));
        });
    }

    private static CountDownLatch occupa(Attori a, Scambio s) {
        CountDownLatch via = new CountDownLatch(1);
        a.attore("Treno0", () -> {
            s.entra(NORD, 2, 'B', 0);
            via.await();
            s.esci(0);
        });
        a.attendiEvento("ENTRA", 0, "un treno non riesce a entrare nel tratto libero");
        return via;
    }

    private static void accoda(Attori a, Scambio s, int id, int direzione, int binario, char categoria) {
        a.accoda("Treno" + id, "ARRIVA", "ENTRA", id, "il treno " + id + " entra mentre il tratto è occupato dal treno 0", () -> {
            s.entra(direzione, binario, categoria, id);
            s.esci(id);
        });
    }

    private static String classe(int direzione, int binario, int categoria) {
        return (direzione == SUD ? "SUD" : "NORD") + "-" + binario + "-" + (categoria == 0 ? "A" : "B");
    }
}
