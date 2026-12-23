import java.util.ArrayList;
import java.util.List;

/**
 * Variante: una sola lista di clienti in ordine di arrivo e aging. Uno standard sorpassato 6 volte viene trattato
 * come un premium e non cede più il passo alle riconsegne. I veicoli sono un vettore indicizzato dalla categoria (0 = A, 1 = B).
 */
public class AutonoleggioRiconsegna {
    private static final int K = 6;

    private static class Cliente {
        final boolean premium;
        final int adatta; // la categoria adatta al numero di passeggeri
        int sorpassi = 0;

        Cliente(boolean premium, int adatta) {
            this.premium = premium;
            this.adatta = adatta;
        }
    }

    private final int[] veicoli;
    private final List<Cliente> attesa = new ArrayList<>();
    private int sportelli;
    private int riconsegne = 0; // in attesa di uno sportello

    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) {
        this.sportelli = sportelli;
        veicoli = new int[] {mA, mB};
    }

    private int categoriaPer(Cliente c) {
        if (veicoli[c.adatta] > 0) return c.adatta;
        return c.premium && veicoli[0] > 0 ? 0 : -1;
    }

    /** Il primo servibile con precedenza (premium o in attesa da troppo), altrimenti il primo servibile. */
    private Cliente scelto() {
        Cliente primo = null;
        for (Cliente c : attesa) {
            if (categoriaPer(c) == -1) continue;
            if (c.premium || c.sorpassi >= K) return c;
            if (primo == null) primo = c;
        }
        return primo;
    }

    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        Cliente io = new Cliente(premium, passeggeri <= 4 ? 1 : 0);
        attesa.add(io);
        while (sportelli == 0 || (riconsegne > 0 && io.sorpassi < K) || scelto() != io) wait();
        int cat = categoriaPer(io);
        for (Cliente c : attesa) {
            if (c == io) break;
            c.sorpassi++; // chi era arrivato prima
        }
        attesa.remove(io);
        sportelli--;
        veicoli[cat]--;
        char categoria = cat == 0 ? 'A' : 'B';
        Traccia.evento("NOLEGGIO", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        notifyAll();
        return categoria;
    }

    public synchronized void lasciaSportello(int id) {
        sportelli++;
        Traccia.evento("LASCIA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void riconsegna(int id, char categoria) throws InterruptedException {
        Traccia.evento("RICHIESTA_RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        riconsegne++;
        while (sportelli == 0) wait();
        riconsegne--;
        for (Cliente c : attesa) c.sorpassi++;
        veicoli[categoria == 'A' ? 0 : 1]++;
        Traccia.evento("RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
