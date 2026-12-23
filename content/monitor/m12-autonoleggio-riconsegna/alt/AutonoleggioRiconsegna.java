import java.util.LinkedList;

/**
 * Variante: una lista per ogni tipo di attesa e una quota per ciascuna lista standard. Dopo 4 clienti passati davanti
 * al suo primo cliente, che poteva già avere un veicolo, la lista ha la precedenza anche sui premium.
 */
public class AutonoleggioRiconsegna {
    private static final int QUOTA = 4;
    private static final int MAX_RICONSEGNE_CONSECUTIVE = 5;

    private class Richiesta {
        final boolean premium;
        final int passeggeri;
        final long numero = prossimoNumero++; // ordine di arrivo

        Richiesta(boolean premium, int passeggeri) {
            this.premium = premium;
            this.passeggeri = passeggeri;
        }
    }

    private int sportelliLiberi, liberiA, liberiB;
    private final LinkedList<Richiesta> premium = new LinkedList<>();  // liste di attesa, in ordine di arrivo
    private final LinkedList<Richiesta> standardA = new LinkedList<>();
    private final LinkedList<Richiesta> standardB = new LinkedList<>();
    private int sorpassiA = 0, sorpassiB = 0; // subiti dal primo di ciascuna lista standard mentre poteva essere servito
    private long prossimoNumero = 0;
    private int riconsegneInAttesa = 0;
    private int riconsegneConsecutive = 0; // passate davanti a un noleggio che poteva iniziare

    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) {
        sportelliLiberi = sportelli;
        liberiA = mA;
        liberiB = mB;
    }

    private LinkedList<Richiesta> lista(Richiesta r) {
        return r.premium ? premium : r.passeggeri > 4 ? standardA : standardB;
    }

    /** Il veicolo che r può avere adesso, o '-'. */
    private char veicoloPer(Richiesta r) {
        if (r.passeggeri > 4) return liberiA > 0 ? 'A' : '-';
        if (liberiB > 0) return 'B';
        return r.premium && liberiA > 0 ? 'A' : '-'; // classe superiore solo ai premium
    }

    private boolean prontaA() {
        return !standardA.isEmpty() && liberiA > 0;
    }

    private boolean prontaB() {
        return !standardB.isEmpty() && liberiB > 0;
    }

    /** Chi può noleggiare adesso: le liste standard a quota raggiunta, poi i premium, poi lo standard arrivato prima. */
    private Richiesta prossimo() {
        if (prontaA() && sorpassiA >= QUOTA) return standardA.getFirst();
        if (prontaB() && sorpassiB >= QUOTA) return standardB.getFirst();
        for (Richiesta r : premium) {
            if (veicoloPer(r) != '-') return r; // un premium che aspetta una A non blocca chi può avere una B
        }
        if (prontaA() && prontaB()) {
            return standardA.getFirst().numero < standardB.getFirst().numero ? standardA.getFirst() : standardB.getFirst();
        }
        return prontaA() ? standardA.getFirst() : prontaB() ? standardB.getFirst() : null;
    }

    /** Le riconsegne hanno la precedenza sugli sportelli, ma dopo 5 di seguito passa un noleggio. */
    private boolean cedoAlleRiconsegne() {
        return riconsegneInAttesa > 0 && riconsegneConsecutive < MAX_RICONSEGNE_CONSECUTIVE;
    }

    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        Richiesta io = new Richiesta(premium, passeggeri);
        lista(io).addLast(io);
        // chi attende non tiene né lo sportello né un veicolo
        while (sportelliLiberi == 0 || cedoAlleRiconsegne() || prossimo() != io) wait();
        char categoria = veicoloPer(io);
        if (prontaA()) sorpassiA++;
        if (prontaB()) sorpassiB++;
        if (lista(io) == standardA) sorpassiA = 0;
        if (lista(io) == standardB) sorpassiB = 0;
        lista(io).remove(io);
        riconsegneConsecutive = 0;
        sportelliLiberi--;
        if (categoria == 'A') liberiA--;
        else liberiB--;
        Traccia.evento("NOLEGGIO", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        notifyAll(); // un altro cliente può avere sportello e veicolo
        return categoria;
    }

    public synchronized void lasciaSportello(int id) {
        sportelliLiberi++;
        Traccia.evento("LASCIA", id); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void riconsegna(int id, char categoria) throws InterruptedException {
        Traccia.evento("RICHIESTA_RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        riconsegneInAttesa++;
        // cede il passo solo a quota raggiunta e solo se un noleggio può davvero iniziare
        while (sportelliLiberi == 0 || (!cedoAlleRiconsegne() && prossimo() != null)) wait();
        riconsegneInAttesa--;
        riconsegneConsecutive = prossimo() != null ? riconsegneConsecutive + 1 : 0;
        // lo sportello serve solo per la durata di questo metodo: non c'è bisogno di scalarlo e rimetterlo
        if (categoria == 'A') liberiA++;
        else liberiB++;
        Traccia.evento("RICONSEGNA", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
