import java.util.LinkedList;

public class Ponte {
    private static final int MAX_SPECIALI_CONSECUTIVI = 3;

    private static class Coda {
        final LinkedList<Integer> speciali = new LinkedList<>();
        final LinkedList<Integer> normali = new LinkedList<>();
        int specialiConsecutivi = 0; // entrati di seguito mentre un normale attendeva

        boolean vuota() {
            return speciali.isEmpty() && normali.isEmpty();
        }

        /** Chi è il prossimo: uno speciale, se c'è, ma dopo 3 di seguito passa un normale. */
        int prossimo() {
            boolean toccaAlNormale = speciali.isEmpty() || (!normali.isEmpty() && specialiConsecutivi >= MAX_SPECIALI_CONSECUTIVI);
            return toccaAlNormale ? normali.getFirst() : speciali.getFirst();
        }
    }

    private final int P;
    private final Coda[] code = {new Coda(), new Coda()}; // una per senso
    private int senso = 0;
    private int sulPonte = 0;
    private int ingressi = 0; // ingressi dall'ultimo cambio di senso

    public Ponte(int P) {
        this.P = P;
    }

    /** Il vigile: inverte il senso di marcia. Va chiamato solo a ponte vuoto, per ogni inversione. */
    private void cambiaSenso() {
        senso = 1 - senso;
        ingressi = 0;
        Traccia.evento("CAMBIO", senso); // non rimuovere: serve alla correzione
    }

    private boolean turnoFinito() {
        return ingressi >= P && !code[1 - senso].vuota();
    }

    /** Il vigile interviene solo a ponte vuoto, se dall'altra parte c'è qualcuno e questo senso ha finito (coda vuota o P ingressi). */
    private void controllaVigile() {
        if (sulPonte == 0 && !code[1 - senso].vuota() && (code[senso].vuota() || ingressi >= P)) cambiaSenso();
    }

    public synchronized void entra(int senso, boolean speciale, int id) throws InterruptedException {
        Traccia.evento("ARRIVA", id, senso, speciale ? 1 : 0); // non rimuovere: serve alla correzione
        Coda coda = code[senso];
        LinkedList<Integer> mia = speciale ? coda.speciali : coda.normali;
        mia.addLast(id);
        controllaVigile(); // se il ponte è vuoto nessuna uscita lo farebbe intervenire
        while (this.senso != senso || sulPonte == P || turnoFinito() || (speciale ? coda.prossimo() != coda.speciali.getFirst() : coda.prossimo() != id)) wait(); // errore: tra gli speciali passa il primo che si sveglia
        mia.remove((Integer) id);
        coda.specialiConsecutivi = speciale && !coda.normali.isEmpty() ? coda.specialiConsecutivi + 1 : 0;
        sulPonte++;
        ingressi++;
        Traccia.evento("ENTRA", id, senso); // non rimuovere: serve alla correzione
        notifyAll(); // dietro può esserci chi trova ancora posto
    }

    public synchronized void esci(int senso, int id) {
        sulPonte--;
        Traccia.evento("ESCE", id, senso); // non rimuovere: serve alla correzione
        controllaVigile();
        notifyAll();
    }
}
