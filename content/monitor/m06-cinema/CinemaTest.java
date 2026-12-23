import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Harness di m06: coda mai oltre il massimo, rifiuti solo a coda piena, biglietti = min(richiesti, rimasti). Il turno
 * (FIFO per zona) si verifica nello scenario, facendo chiamare compra in ordine inverso a quello della coda.
 */
public class CinemaTest extends Harness {
    private static final int POSTI = 20, MAX_CODA = 3;

    public static void main(String[] args) {
        new CinemaTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Cinema";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Cinema c = new Cinema(POSTI, MAX_CODA);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k, zona = r.nextInt(4);
                    Attori.pausa(r, 3);
                    if (!c.entraInCoda(zona, id)) continue;
                    Attori.pausa(r, 3);
                    c.compra(zona, r.nextInt(3) == 0 ? 4 : 1, id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        int[] inCoda = new int[4], venduti = new int[4];
        Map<Integer, Integer> zonaDi = new HashMap<>();
        for (Traccia.Evento e : eventi) {
            int id = e.id(), z = e.dati()[0];
            switch (e.tipo()) {
                case "CODA" -> {
                    zonaDi.put(id, z);
                    if (++inCoda[z] > MAX_CODA) v.add(violazione(e, "il cliente " + id + " entra nella coda piena della zona " + z + ": " + inCoda[z] + " clienti, massimo " + MAX_CODA));
                }
                case "RIFIUTATO" -> {
                    if (inCoda[z] < MAX_CODA) v.add(violazione(e, "il cliente " + id + " è rifiutato ma nella coda della zona " + z + " ci sono solo " + inCoda[z] + " clienti su " + MAX_CODA));
                }
                case "COMPRA" -> {
                    int quanti = e.dati()[1], acquistati = e.dati()[2], rimasti = POSTI - venduti[z];
                    if (zonaDi.remove(id) == null) v.add(violazione(e, "il cliente " + id + " compra senza essere in coda"));
                    if (acquistati != Math.min(quanti, rimasti)) v.add(violazione(e, "il cliente " + id + " chiede " + quanti + " biglietti con " + rimasti + " posti rimasti nella zona " + z + " e ne riceve " + acquistati + " invece di " + Math.min(quanti, rimasti)));
                    inCoda[z]--;
                    venduti[z] += acquistati;
                }
                default -> { }
            }
        }
        return v;
    }

    @Override
    protected List<String> avvisi(List<Traccia.Evento> eventi) {
        return possibileStarvation(eventi, "cliente", "CODA", "COMPRA");
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("turno: si compra in ordine di coda", a -> {
                Cinema c = new Cinema(10, 5);
                a.attore("Coda", () -> {
                    for (int id = 0; id < 4; id++) a.verifica(c.entraInCoda(2, id), "entraInCoda ha restituito false con la coda non piena");
                });
                a.attendiEvento("CODA", 3, "i clienti non riescono a mettersi in coda");
                for (int i = 3; i >= 1; i--) {
                    final int id = i;
                    Thread t = a.attore("Cliente" + id, () -> c.compra(2, 1, id));
                    a.restaInAttesa(t, "COMPRA", id, "il cliente " + id + " compra mentre davanti a lui nella coda c'è ancora il cliente 0");
                }
                a.attore("Cliente0", () -> c.compra(2, 1, 0));
                a.attendiTerminati(5000);
                a.verifica(ordine("COMPRA").equals(List.of(0, 1, 2, 3)), "in coda nell'ordine [0, 1, 2, 3], hanno comprato nell'ordine " + ordine("COMPRA"));
            }),
            scenario("coda piena: il cliente è rifiutato, le altre zone no", a -> {
                Cinema c = new Cinema(10, 2);
                a.attore("Clienti", () -> {
                    a.verifica(c.entraInCoda(0, 0) && c.entraInCoda(0, 1), "entraInCoda ha restituito false con la coda non piena");
                    a.verifica(!c.entraInCoda(0, 2), "entraInCoda ha restituito true con la coda piena (2 clienti, massimo 2)");
                    a.verifica(c.entraInCoda(1, 3), "entraInCoda ha restituito false per una zona con la coda vuota");
                    c.compra(0, 1, 0);
                    a.verifica(c.entraInCoda(0, 4), "entraInCoda ha restituito false dopo che un acquisto ha liberato un posto in coda");
                });
            }),
            scenario("posti esauriti: si compra solo ciò che resta", a -> {
                Cinema c = new Cinema(5, 10);
                a.attore("Clienti", () -> {
                    int[] quanti = {4, 4, 1}, attesi = {4, 1, 0};
                    for (int id = 0; id < 3; id++) {
                        c.entraInCoda(3, id);
                        int n = c.compra(3, quanti[id], id);
                        a.verifica(n == attesi[id], "compra(" + quanti[id] + " biglietti) ha restituito " + n + " invece di " + attesi[id] + " (zona da 5 posti, acquisti richiesti in ordine: 4, 4, 1)");
                    }
                });
            }));
    }
}
