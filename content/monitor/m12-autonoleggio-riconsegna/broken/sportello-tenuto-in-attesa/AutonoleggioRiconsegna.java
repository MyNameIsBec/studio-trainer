import java.util.LinkedList;

public class AutonoleggioRiconsegna {
    private static final int MAX_PREMIUM_CONSECUTIVI = 3;
    private static final int MAX_RICONSEGNE_CONSECUTIVE = 5;

    private static class Richiesta {
        final boolean premium;
        final int passeggeri;

        Richiesta(boolean premium, int passeggeri) {
            this.premium = premium;
            this.passeggeri = passeggeri;
        }
    }

    private int sportelliLiberi, liberiA, liberiB;
    private final LinkedList<Richiesta> premium = new LinkedList<>();  // liste di attesa, in ordine di arrivo
    private final LinkedList<Richiesta> standardA = new LinkedList<>();
    private final LinkedList<Richiesta> standardB = new LinkedList<>();
    private int premiumConsecutivi = 0; // serviti di seguito mentre uno standard attendeva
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

    private Richiesta primoStandard() {
        if (!standardA.isEmpty() && liberiA > 0) return standardA.getFirst();
        if (!standardB.isEmpty() && liberiB > 0) return standardB.getFirst();
        return null;
    }

    /** Chi può noleggiare adesso: prima i premium, ma dopo 3 di seguito tocca a uno standard. */
    private Richiesta prossimo() {
        if (premiumConsecutivi >= MAX_PREMIUM_CONSECUTIVI && primoStandard() != null) return primoStandard();
        for (Richiesta r : premium) {
            if (veicoloPer(r) != '-') return r; // un premium che aspetta una A non blocca chi può avere una B
        }
        return primoStandard();
    }

    /** Le riconsegne hanno la precedenza sugli sportelli, ma dopo 5 di seguito passa un noleggio. */
    private boolean cedoAlleRiconsegne() {
        return riconsegneInAttesa > 0 && riconsegneConsecutive < MAX_RICONSEGNE_CONSECUTIVE;
    }

    public synchronized char noleggia(int id, boolean premium, int passeggeri) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, premium ? 1 : 0, passeggeri); // non rimuovere: serve alla correzione
        Richiesta io = new Richiesta(premium, passeggeri);
        lista(io).addLast(io);
        while (sportelliLiberi == 0 || cedoAlleRiconsegne()) wait();
        sportelliLiberi--; // errore: occupa lo sportello e poi aspetta il veicolo
        while (prossimo() != io) wait();
        char categoria = veicoloPer(io);
        lista(io).remove(io);
        premiumConsecutivi = premium && !(standardA.isEmpty() && standardB.isEmpty()) ? premiumConsecutivi + 1 : 0;
        riconsegneConsecutive = 0;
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
