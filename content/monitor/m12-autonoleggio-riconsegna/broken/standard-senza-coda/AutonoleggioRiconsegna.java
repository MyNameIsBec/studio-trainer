import java.util.LinkedList;

public class AutonoleggioRiconsegna {
    private static final int K = 4; // aging: dopo K sorpassi uno standard vale come un premium
    private static final int MAX_RICONSEGNE_CONSECUTIVE = 5;

    private static class Richiesta {
        final boolean premium;
        final int passeggeri;
        int sorpassi = 0; // clienti arrivati dopo e serviti prima

        Richiesta(boolean premium, int passeggeri) {
            this.premium = premium;
            this.passeggeri = passeggeri;
        }
    }

    private int sportelliLiberi, liberiA, liberiB;
    private final LinkedList<Richiesta> attesa = new LinkedList<>(); // tutti i clienti in attesa, in ordine di arrivo
    private int riconsegneInAttesa = 0;
    private int riconsegneConsecutive = 0; // passate davanti a un noleggio che poteva iniziare

    public AutonoleggioRiconsegna(int sportelli, int mA, int mB) {
        sportelliLiberi = sportelli;
        liberiA = mA;
        liberiB = mB;
    }

    /** Il veicolo che r può avere adesso, o '-'. */
    private char veicoloPer(Richiesta r) {
        if (r.passeggeri > 4) return liberiA > 0 ? 'A' : '-';
        if (liberiB > 0) return 'B';
        return r.premium && liberiA > 0 ? 'A' : '-'; // classe superiore solo ai premium
    }

    /** Chi può noleggiare adesso: il primo premium (o standard con K sorpassi) che ha un veicolo, altrimenti il primo standard. */
    private Richiesta prossimo() {
        Richiesta standard = null;
        for (Richiesta r : attesa) {
            if (veicoloPer(r) == '-') continue; // chi aspetta un veicolo che non c'è non blocca gli altri
            if (r.premium || r.sorpassi >= K) return r;
            if (standard == null) standard = r;
        }
        return standard;
    }

    /** Le riconsegne hanno la precedenza sugli sportelli, ma dopo 5 di seguito passa un noleggio. */
    private boolean cedoAlleRiconsegne() {
        return riconsegneInAttesa > 0 && riconsegneConsecutive < MAX_RICONSEGNE_CONSECUTIVE;
    }

    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        Richiesta io = new Richiesta(premium, passeggeri);
        attesa.addLast(io);
        // chi attende non tiene né lo sportello né un veicolo
        while (sportelliLiberi == 0 || cedoAlleRiconsegne() || !tocca(io)) wait();
        char categoria = veicoloPer(io);
        for (Richiesta r : attesa) {
            if (r == io) break;
            r.sorpassi++; // era arrivato prima di me
        }
        attesa.remove(io);
        riconsegneConsecutive = 0;
        sportelliLiberi--;
        if (categoria == 'A') liberiA--;
        else liberiB--;
        Traccia.evento("NOLEGGIO", id, categoria == 'A' ? 0 : 1); // non rimuovere: serve alla correzione
        notifyAll(); // un altro cliente può avere sportello e veicolo
        return categoria;
    }

    /** Errore: tra gli standard passa il primo che si sveglia, non il primo arrivato. */
    private boolean tocca(Richiesta io) {
        Richiesta p = prossimo();
        return p == io || (p != null && !p.premium && !io.premium && veicoloPer(io) != '-');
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
