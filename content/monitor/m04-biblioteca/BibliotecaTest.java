import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.CountDownLatch;

/**
 * Harness di m04: copie, stanze e tavoli mai oltre la capacità; NO_LIBRO solo a copie finite. La preferenza per la
 * stanza si verifica con esattezza negli scenari; nello stress solo per chi, in ogni istante della sua attesa, aveva
 * una stanza libera anche contando gli altri in attesa (chi libera può assegnare la postazione a uno di loro, che
 * registra l'evento solo quando si sveglia).
 */
public class BibliotecaTest extends Harness {
    private static final List<String> TITOLI = List.of("Algoritmi", "Basi di dati", "Calcolo numerico"); // ordine alfabetico
    private static final int[] COPIE = {4, 2, 6};
    private static final int TAVOLI = 3, STANZE = 2;

    public static void main(String[] args) {
        new BibliotecaTest().esegui(args);
    }

    /** Una mappa nuova per ogni monitor, che potrebbe tenerla e modificarla. */
    private static Map<String, Integer> copie(int... quante) {
        Map<String, Integer> m = new HashMap<>();
        for (int k = 0; k < quante.length; k++) m.put(TITOLI.get(k), quante[k]);
        return m;
    }

    @Override
    protected String nome() {
        return "Biblioteca";
    }

    @Override
    protected void stress(Random rnd, Attori attori) {
        Biblioteca b = new Biblioteca(copie(COPIE), TAVOLI, STANZE);
        for (int i = 0; i < 24; i++) {
            final int t = i;
            final Random r = new Random(rnd.nextLong());
            attori.attore("Cliente" + t, () -> {
                for (int k = 0; k < 3; k++) {
                    int id = t * 3 + k;
                    String libro = TITOLI.get(r.nextInt(TITOLI.size()));
                    Attori.pausa(r, 3);
                    if (!b.prendiLibro(libro, id)) continue;
                    boolean stanza = b.prendiPostazione(id);
                    Attori.pausa(r, 3);
                    b.liberaPostazione(stanza, id);
                    b.restituisciLibro(libro, id);
                }
            });
        }
    }

    @Override
    protected List<String> verificaInvarianti(List<Traccia.Evento> eventi) {
        List<String> v = new ArrayList<>();
        int[] fuori = new int[COPIE.length];
        Set<Integer> inStanza = new HashSet<>(), alTavolo = new HashSet<>();
        // chi attende una postazione → c'è sempre stata, da quando ha il libro, una stanza libera anche per lui?
        Map<Integer, Boolean> semprePosto = new HashMap<>();
        for (Traccia.Evento e : eventi) {
            int id = e.id();
            switch (e.tipo()) {
                case "LIBRO" -> {
                    int k = e.dati()[0];
                    if (++fuori[k] > COPIE[k]) v.add(violazione(e, "il cliente " + id + " prende \"" + TITOLI.get(k) + "\" ma le copie sono finite: " + fuori[k] + " in prestito su " + COPIE[k]));
                    semprePosto.put(id, true);
                }
                case "NO_LIBRO" -> {
                    int k = e.dati()[0];
                    if (fuori[k] < COPIE[k]) v.add(violazione(e, "il cliente " + id + " va via senza \"" + TITOLI.get(k) + "\" ma " + (COPIE[k] - fuori[k]) + " copie sono disponibili"));
                }
                case "RESTITUISCE" -> fuori[e.dati()[0]]--;
                case "STANZA" -> {
                    semprePosto.remove(id);
                    inStanza.add(id);
                    if (inStanza.size() > STANZE) v.add(violazione(e, "il cliente " + id + " entra in una stanza ma sono tutte occupate: " + inStanza.size() + " clienti per " + STANZE + " stanze"));
                }
                case "TAVOLO" -> {
                    boolean potevaAvereUnaStanza = semprePosto.getOrDefault(id, false);
                    semprePosto.remove(id);
                    alTavolo.add(id);
                    if (alTavolo.size() > TAVOLI) v.add(violazione(e, "il cliente " + id + " prende un tavolo ma sono tutti occupati: " + alTavolo.size() + " clienti per " + TAVOLI + " tavoli"));
                    if (potevaAvereUnaStanza) v.add(violazione(e, "il cliente " + id + " prende un tavolo con una stanza libera"));
                }
                case "LIBERA" -> {
                    boolean stanza = e.dati()[0] == 1;
                    if (!(stanza ? inStanza : alTavolo).remove(id)) {
                        v.add(violazione(e, "il cliente " + id + " libera " + (stanza ? "una stanza" : "un tavolo") + " che non occupava (l'evento " + (stanza ? "STANZA" : "TAVOLO") + " manca, o prendiPostazione ha restituito il valore sbagliato)"));
                    }
                }
                default -> { }
            }
            if (STANZE - inStanza.size() < semprePosto.size()) semprePosto.replaceAll((x, y) -> false);
        }
        return v;
    }

    @Override
    protected List<Scenario> scenari() {
        return List.of(
            scenario("prima la stanza, poi il tavolo", a -> {
                Biblioteca b = new Biblioteca(copie(2, 2, 2), 1, 1);
                a.attore("Cliente0", () -> a.verifica(b.prendiPostazione(0), "prendiPostazione ha restituito false (tavolo) con una stanza libera"));
                a.attendiEvento("STANZA", 0, "con stanza e tavolo liberi il cliente 0 non riceve la stanza");
                a.attore("Cliente1", () -> a.verifica(!b.prendiPostazione(1), "prendiPostazione ha restituito true (stanza) con l'unica stanza occupata"));
                a.attendiEvento("TAVOLO", 1, "con la stanza occupata e il tavolo libero il cliente 1 non riceve il tavolo");
            }),
            scenario("attesa di una postazione: si riceve quella che si libera", a -> {
                Biblioteca b = new Biblioteca(copie(4, 4, 4), 1, 1);
                CountDownLatch viaStanza = new CountDownLatch(1), viaTavolo = new CountDownLatch(1);
                a.attore("Cliente0", () -> {
                    b.prendiPostazione(0);
                    viaStanza.await();
                    b.liberaPostazione(true, 0);
                });
                a.attendiEvento("STANZA", 0, "con stanza e tavolo liberi il cliente 0 non riceve la stanza");
                a.attore("Cliente1", () -> {
                    b.prendiPostazione(1);
                    viaTavolo.await();
                    b.liberaPostazione(false, 1);
                });
                a.attendiEvento("TAVOLO", 1, "con la stanza occupata e il tavolo libero il cliente 1 non riceve il tavolo");
                Thread due = a.attore("Cliente2", () -> b.prendiPostazione(2));
                a.restaInAttesa(due, "STANZA", 2, "il cliente 2 riceve una stanza ma è tutto occupato");
                a.verifica(primo("TAVOLO", 2) == null, "il cliente 2 riceve un tavolo ma è tutto occupato");
                viaStanza.countDown();
                a.attendiEvento("STANZA", 2, "si è liberata la stanza ma il cliente 2 in attesa non la riceve");
                Thread tre = a.attore("Cliente3", () -> b.prendiPostazione(3));
                a.restaInAttesa(tre, "TAVOLO", 3, "il cliente 3 riceve un tavolo ma è tutto occupato");
                viaTavolo.countDown();
                a.attendiEvento("TAVOLO", 3, "si è liberato il tavolo ma il cliente 3 in attesa non lo riceve");
            }),
            scenario("due postazioni liberate insieme: le ricevono in due", a -> {
                for (boolean scossa : new boolean[] {true, false}) {
                    Traccia.reset();
                    Biblioteca b = new Biblioteca(copie(4, 4, 4), 1, 1);
                    a.attore("Primi", () -> {
                        b.prendiPostazione(0);
                        b.prendiPostazione(1);
                    });
                    a.attendiEvento("TAVOLO", 1, "con la stanza occupata e il tavolo libero il cliente 1 non riceve il tavolo");
                    for (int id = 2; id <= 3; id++) {
                        final int c = id;
                        Thread t = a.attore("Cliente" + id + (scossa ? "" : "bis"), () -> b.prendiPostazione(c));
                        a.restaInAttesa(t, "STANZA", id, "il cliente " + id + " riceve una stanza ma è tutto occupato");
                        a.verifica(primo("TAVOLO", id) == null, "il cliente " + id + " riceve un tavolo ma è tutto occupato");
                    }
                    if (scossa) a.scuoti(b, "Cliente2");
                    a.insieme(b, () -> b.liberaPostazione(true, 0), () -> b.liberaPostazione(false, 1));
                    a.attendiEventi("STANZA", 2, "si sono liberati la stanza e il tavolo, ma nessuno dei clienti 2 e 3 riceve la stanza");
                    a.attendiEventi("TAVOLO", 2, "si sono liberati la stanza e il tavolo: uno dei clienti 2 e 3 ha avuto la stanza, ma l'altro resta in attesa accanto al tavolo libero (manca un notifyAll dopo l'ingresso?)");
                    a.attendiTerminati(5000);
                }
            }),
            scenario("copie finite: si va via senza attendere", a -> {
                String libro = TITOLI.get(1);
                Biblioteca b = new Biblioteca(copie(1, 1, 1), 1, 1);
                a.attore("Clienti", () -> {
                    a.verifica(b.prendiLibro(libro, 0), "prendiLibro ha restituito false con una copia disponibile");
                    a.verifica(!b.prendiLibro(libro, 1), "prendiLibro ha restituito true con le copie finite");
                    a.verifica(b.prendiLibro(TITOLI.get(0), 2), "prendiLibro ha restituito false per un altro libro, che ha una copia disponibile");
                    b.restituisciLibro(libro, 0);
                    a.verifica(b.prendiLibro(libro, 3), "prendiLibro ha restituito false dopo la restituzione della copia");
                });
                a.attendiTerminati(5000);
                a.verifica(ordine("NO_LIBRO").equals(List.of(1)), "NO_LIBRO deve comparire solo per il cliente 1, invece compare per " + ordine("NO_LIBRO"));
            }));
    }
}
