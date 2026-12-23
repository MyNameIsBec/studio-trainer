import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedList;
import java.util.Map;
import java.util.Set;

/** Variante: chi libera qualcosa assegna subito sportello e veicolo al prossimo, che registra il noleggio al risveglio. */
public class AutonoleggioRiconsegna {
    private int sportelli, a, b;
    private final LinkedList<int[]> premium = new LinkedList<>(), standard = new LinkedList<>(); // id, passeggeri
    private final Map<Integer, Character> assegnati = new HashMap<>();
    private final LinkedList<Integer> riconsegne = new LinkedList<>();
    private final Set<Integer> allaRiconsegna = new HashSet<>();

    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) {
        this.sportelli = sportelli;
        a = mA;
        b = mB;
    }

    private boolean assegnaUno(LinkedList<int[]> lista, boolean superiore) {
        for (int[] r : lista) {
            boolean conB = r[1] <= 4 && b > 0;
            if (!conB && !(a > 0 && (r[1] > 4 || superiore))) continue;
            if (conB) b--;
            else a--;
            sportelli--;
            lista.remove(r);
            assegnati.put(r[0], conB ? 'B' : 'A');
            return true;
        }
        return false;
    }

    private void assegna() {
        while (sportelli > 0) {
            if (!riconsegne.isEmpty()) {
                allaRiconsegna.add(riconsegne.removeFirst());
                sportelli--;
            } else if (!assegnaUno(premium, true) && !assegnaUno(standard, false)) {
                break;
            }
        }
        notifyAll();
    }

    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        (premium ? this.premium : standard).addLast(new int[] {id, passeggeri});
        assegna();
        while (!assegnati.containsKey(id)) wait();
        char categoria = assegnati.remove(id);
        Traccia.evento("NOLEGGIO", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        return categoria;
    }

    public synchronized void lasciaSportello(int id) {
        sportelli++;
        Traccia.evento("LASCIA", id); // non rimuovere: serve alla correzione
        assegna();
    }

    public synchronized void riconsegna(int id, char categoria) throws InterruptedException {
        Traccia.evento("RICHIESTA_RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        riconsegne.addLast(id);
        assegna();
        while (!allaRiconsegna.remove(id)) wait();
        sportelli++; // finito: lo sportello che mi era stato assegnato torna libero
        if (categoria == 'A') a++;
        else b++;
        Traccia.evento("RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        assegna();
    }
}
