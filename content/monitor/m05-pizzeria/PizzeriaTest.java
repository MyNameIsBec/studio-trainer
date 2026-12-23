import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m05: ogni pizza attraversa le fasi in ordine; postazioni e forni mai oltre la capacità né condivisi.
 * Nello stress ogni cliente ordina tutte le sue pizze e poi le ritira: così l'operatore 2 può tenerne più d'una in
 * forno senza che manchino gli ordini da cui dipende. L'attesa del forno si verifica in uno scenario con due thread.
 */
public class PizzeriaTest extends Harness {
    private static final int FORNI = 3, POSTAZIONI = 5, CLIENTI = 22, GIRI = 3;
    private static final List<String> FASI = List.of("ORDINE", "STESA", "CONDITA", "INFORNATA", "SFORNATA", "RITIRATA");

    public static void main(String[] args) {
        new PizzeriaTest().esegui(args);
    }

    @Override
    protected String nome() {
        return "Pizzeria";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Pizzeria z = new Pizzeria(FORNI, POSTAZIONI);
        final int totale = CLIENTI * GIRI;
        final Random r1 = new Random(rnd.nextLong()), r2 = new Random(rnd.nextLong());
        attori.attore("Operatore1", () -> {
            for (int k = 0; k < totale; k++) {
                z.stendi();
                Attori.pausa(r1, 1);
            }
        });
        attori.attore("Operatore2", () -> {
            Deque<Integer> inForno = new ArrayDeque<>();
            for (int k = 0; k < totale; k++) {
                int id = z.condisci();
                if (inForno.size() == FORNI) z.sforna(inForno.removeFirst());
                z.inforna(id);
                inForno.addLast(id);
                Attori.pausa(r2, 1);
                if (r2.nextBoolean()) z.sforna(inForno.removeFirst());
            }
            while (!inForno.isEmpty()) z.sforna(inForno.removeFirst());
        });
        for (int i = 0; i < CLIENTI; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < GIRI; k++) {
                    Attori.pausa(r, 3);
                    z.ordina(1 + t * GIRI + k);
                }
                for (int k = 0; k < GIRI; k++) z.ritira(1 + t * GIRI + k);
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        Map<Integer, Integer> fase = new HashMap<>();            // pizza → ultima fase raggiunta
        Map<Integer, Integer> postazioni = new HashMap<>(), forni = new HashMap<>(); // pizza → indice
        for (Traccia.Evento e : eventi) {
            int id = e.id(), f = FASI.indexOf(e.tipo());
            if (f < 0) continue;
            int prima = fase.getOrDefault(id, -1);
            if (prima != f - 1) {
                v.add(violazione(e, "la pizza " + id + " passa a " + e.tipo() + (prima < 0 ? " senza essere stata ordinata" : " dopo " + FASI.get(prima)) + ": l'ordine delle fasi è " + String.join(", ", FASI)));
            }
            fase.put(id, f);
            switch (e.tipo()) {
                case "STESA" -> occupa(v, e, postazioni, POSTAZIONI, "postazione", "postazioni");
                case "CONDITA" -> stessoPosto(v, e, postazioni, "postazione");
                case "INFORNATA" -> {
                    postazioni.remove(id);
                    occupa(v, e, forni, FORNI, "forno", "forni");
                }
                case "SFORNATA" -> {
                    stessoPosto(v, e, forni, "forno");
                    forni.remove(id);
                }
                default -> { }
            }
        }
        return v;
    }

    private static void occupa(List<String> v, Traccia.Evento e, Map<Integer, Integer> posti, int capacita, String uno, String tanti) {
        int posto = e.dati()[0];
        for (Map.Entry<Integer, Integer> p : posti.entrySet()) {
            if (p.getValue() == posto) v.add(violazione(e, "la pizza " + e.id() + " va in " + uno + " " + posto + ", già in uso per la pizza " + p.getKey()));
        }
        posti.put(e.id(), posto);
        if (posti.size() > capacita) v.add(violazione(e, posti.size() + " " + tanti + " in uso su " + capacita));
    }

    private static void stessoPosto(List<String> v, Traccia.Evento e, Map<Integer, Integer> posti, String uno) {
        Integer posto = posti.get(e.id());
        if (posto != null && posto != e.dati()[0]) {
            v.add(violazione(e, e.tipo() + " per la pizza " + e.id() + " indica " + uno + " " + e.dati()[0] + ", ma la pizza è in " + uno + " " + posto));
        }
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("ogni fase attende la precedente", a -> {
                Pizzeria z = new Pizzeria(1, 1);
                CountDownLatch cotta = new CountDownLatch(1);
                Thread op2 = a.attore("Operatore2", () -> {
                    int id = z.condisci();
                    z.inforna(id);
                    cotta.await();
                    z.sforna(id);
                });
                a.attendiBloccato(op2, 3000);
                a.verifica(ordine("CONDITA").isEmpty(), "l'operatore 2 condisce una pizza che nessuno ha steso");
                Thread op1 = a.attore("Operatore1", z::stendi);
                a.restaInAttesa(op1, "STESA", -1, "l'operatore 1 stende una pizza che nessuno ha ordinato");
                a.verifica(ordine("STESA").isEmpty(), "l'operatore 1 stende una pizza che nessuno ha ordinato");
                Thread cliente = a.attore("Cliente1", () -> {
                    z.ordina(1);
                    z.ritira(1);
                });
                a.attendiEvento("STESA", 1, "l'operatore 1 in attesa non stende la pizza 1 appena ordinata");
                a.attendiEvento("CONDITA", 1, "l'operatore 2 in attesa non condisce la pizza 1 appena stesa");
                a.restaInAttesa(cliente, "RITIRATA", 1, "il cliente 1 ritira la pizza prima che sia sfornata");
                cotta.countDown();
                a.attendiEvento("RITIRATA", 1, "la pizza 1 è sfornata ma il suo cliente non la ritira");
            }),
            scenario("pizze diverse, postazioni e forni diversi", a -> {
                Pizzeria z = new Pizzeria(2, 2);
                ordinaDue(a, z);
                a.attore("Operatore1", () -> {
                    z.stendi();
                    z.stendi();
                });
                a.attendiEventi("STESA", 2, "le due pizze ordinate non vengono stese anche se ci sono due postazioni");
                a.verifica(primo("STESA", 1).dati()[0] != primo("STESA", 2).dati()[0], "le pizze 1 e 2 sono tutte e due nella postazione " + primo("STESA", 1).dati()[0]);
                a.attore("Operatore2", () -> {
                    int una = z.condisci();
                    z.inforna(una);
                    int altra = z.condisci();
                    z.inforna(altra);
                    z.sforna(una);
                    z.sforna(altra);
                });
                attendiInfornate(a, 2);
                a.verifica(primo("INFORNATA", 1).dati()[0] != primo("INFORNATA", 2).dati()[0], "le pizze 1 e 2 sono tutte e due nel forno " + primo("INFORNATA", 1).dati()[0]);
            }),
            scenario("ognuno ritira la propria pizza", a -> {
                Pizzeria z = new Pizzeria(1, 2);
                Thread op1 = a.attore("Operatore1", () -> {
                    z.stendi();
                    z.stendi();
                });
                a.attendiBloccato(op1, 3000);
                a.verifica(ordine("STESA").isEmpty(), "l'operatore 1 stende una pizza che nessuno ha ordinato");
                Thread uno = a.attore("Cliente1", () -> {
                    z.ordina(1);
                    z.ritira(1);
                });
                a.attendiEvento("STESA", 1, "l'operatore 1 in attesa non stende la pizza 1 appena ordinata");
                Thread due = a.attore("Cliente2", () -> {
                    z.ordina(2);
                    z.ritira(2);
                });
                a.attendiEvento("STESA", 2, "l'operatore 1 non stende la pizza 2 anche se c'è una postazione libera");
                CountDownLatch sforna = new CountDownLatch(1), altra = new CountDownLatch(1);
                int[] prima = new int[1];
                a.attore("Operatore2", () -> {
                    prima[0] = z.condisci();
                    z.inforna(prima[0]);
                    sforna.await();
                    z.sforna(prima[0]);
                    altra.await();
                    int id = z.condisci();
                    z.inforna(id);
                    z.sforna(id);
                });
                attendiInfornate(a, 1);
                a.restaInAttesa(uno, "RITIRATA", 1, "il cliente 1 ritira la pizza prima che sia sfornata");
                a.restaInAttesa(due, "RITIRATA", 2, "il cliente 2 ritira la pizza prima che sia sfornata");
                sforna.countDown();
                int pronta = prima[0], altraPizza = 3 - pronta;
                a.attendiEvento("RITIRATA", pronta, "la pizza " + pronta + " è sfornata ma il suo cliente non la ritira");
                a.restaInAttesa(pronta == 1 ? due : uno, "RITIRATA", altraPizza, "il cliente " + altraPizza + " ritira la pizza, ma è stata sfornata solo la pizza " + pronta);
                altra.countDown();
            }),
            scenario("la postazione si libera quando la pizza va in forno", a -> {
                Pizzeria z = new Pizzeria(1, 1);
                ordinaDue(a, z);
                Thread op1 = a.attore("Operatore1", () -> {
                    z.stendi();
                    z.stendi();
                });
                CountDownLatch inforna = new CountDownLatch(1), sforna = new CountDownLatch(1);
                a.attore("Operatore2", () -> {
                    int id = z.condisci();
                    inforna.await();
                    z.inforna(id);
                    sforna.await();
                    z.sforna(id);
                    id = z.condisci();
                    z.inforna(id);
                    z.sforna(id);
                });
                a.attendiEventi("CONDITA", 1, "l'operatore 2 non condisce la pizza stesa");
                a.restaInAttesa(op1, "STESA", -1, "l'operatore 1 stende una seconda pizza con l'unica postazione occupata");
                a.verifica(ordine("STESA").size() == 1, "l'operatore 1 stende una seconda pizza con l'unica postazione occupata (la pizza condita non è ancora in forno)");
                inforna.countDown();
                a.attendiEventi("STESA", 2, "la prima pizza è in forno ma la sua postazione non si è liberata: l'operatore 1 resta in attesa");
                sforna.countDown();
            }),
            scenario("forni pieni: inforna attende", a -> {
                Pizzeria z = new Pizzeria(1, 2);
                ordinaDue(a, z);
                a.attore("Operatore1", () -> {
                    z.stendi();
                    z.stendi();
                });
                CountDownLatch sforna = new CountDownLatch(1);
                a.attore("Operatore2", () -> {
                    int id = z.condisci();
                    z.inforna(id);
                    sforna.await();
                    z.sforna(id);
                });
                attendiInfornate(a, 1);
                Thread aiuto = a.attore("Aiuto", () -> {
                    int id = z.condisci();
                    z.inforna(id);
                    z.sforna(id);
                });
                a.attendiEventi("CONDITA", 2, "la seconda pizza stesa non viene condita");
                a.restaInAttesa(aiuto, "INFORNATA", -1, "una seconda pizza va in forno con l'unico forno occupato");
                a.verifica(ordine("INFORNATA").size() == 1, "una seconda pizza va in forno con l'unico forno occupato");
                sforna.countDown();
                attendiInfornate(a, 2);
            }));
    }

    /** Due clienti che ordinano le pizze 1 e 2 (in quest'ordine) e poi le ritirano. */
    private static void ordinaDue(Attori a, Pizzeria z) {
        for (int i = 1; i <= 2; i++) {
            final int id = i;
            a.attore("Cliente" + id, () -> {
                z.ordina(id);
                z.ritira(id);
            });
            a.attendiEvento("ORDINE", id, "l'ordine " + id + " non viene registrato: ordina non deve attendere");
        }
    }

    private static void attendiInfornate(Attori a, int n) {
        a.attendiEventi("INFORNATA", n, "la pizza condita non va in forno anche se c'è un forno libero");
    }
}
