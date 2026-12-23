import java.util.LinkedList;

public class Piscina {
    private LinkedList<Integer> codaOccasionaleStandard = new LinkedList<Integer>();
    private LinkedList<Integer> codaOccasionaleVeloci = new LinkedList<Integer>();
    private LinkedList<Integer> codaAbbonati = new LinkedList<Integer>();

    private int M; // numero corsie standard
    private int N; // numero corsie veloci

    private int C1; // capienza corsie standard
    private int C2; //capienza corsie veloci

    private int corsieStandard[];
    private int corsieVeloci[];

    // abbonati passati davanti agli occasionali in attesa, per tipo di corsia
    private int sorpassiStandard = 0;
    private int sorpassiVeloci = 0;
    private static final int MAX_SORPASSI = 3;

    public Piscina(int M, int N, int C1, int C2 ){
        this.M = M;
        this.N = N;
        this.C1 = C1;
        this.C2 = C2;
        this.corsieStandard = new int[M];
        this.corsieVeloci = new int[N];
    }

    private int trovaCorsiaStandardLibera(){
        for(int i = 0; i < M; i++){
            if(corsieStandard[i] < C1)return i;
        }
        return -1;
    }

    private int trovaCorsiaVeloceLibera(){
        for(int i = 0; i < N; i++){
            if(corsieVeloci[i] < C2)return i;
        }
        return -1;
    }

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException {
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        int corsia;
        if(abbonato){
            codaAbbonati.addLast(clienteId);
            boolean inCoda = false;
            while(codaAbbonati.peek() != clienteId || (trovaCorsiaStandardLibera() == -1 && trovaCorsiaVeloceLibera() == -1) || !possoPassare()
                    || (inCoda && (preferisceVeloce ? trovaCorsiaVeloceLibera() : trovaCorsiaStandardLibera()) == -1)){ // errore: dalla coda accetta solo il tipo preferito
                inCoda = true;
                wait();
            }
            codaAbbonati.remove(0);
            if(!codaOccasionaleStandard.isEmpty()) sorpassiStandard++;
            if(!codaOccasionaleVeloci.isEmpty()) sorpassiVeloci++;

            corsia = trovaCorsiaVeloceLibera();
            if(corsia != -1 && (preferisceVeloce || trovaCorsiaStandardLibera() == -1)){
                return occupaCorsiaVeloce(clienteId, corsia);
            }
            return occupaCorsiaStandard(clienteId, trovaCorsiaStandardLibera());
        }
        //CLIENTE OCCASIONALE
        if(preferisceVeloce){
            codaOccasionaleVeloci.addLast(clienteId);
            while(codaOccasionaleVeloci.peek() != clienteId || (!codaAbbonati.isEmpty() && sorpassiVeloci < MAX_SORPASSI) || trovaCorsiaVeloceLibera() == -1){
                wait();
            }
            codaOccasionaleVeloci.remove(0);
            sorpassiVeloci = 0;
            return occupaCorsiaVeloce(clienteId, trovaCorsiaVeloceLibera());
        }
        codaOccasionaleStandard.addLast(clienteId);
        while(codaOccasionaleStandard.peek() != clienteId || (!codaAbbonati.isEmpty() && sorpassiStandard < MAX_SORPASSI) || trovaCorsiaStandardLibera() == -1){
            wait();
        }
        codaOccasionaleStandard.remove(0);
        sorpassiStandard = 0;
        return occupaCorsiaStandard(clienteId, trovaCorsiaStandardLibera());
    }

    // un abbonato si ferma se un occasionale già sorpassato 3 volte ha un posto libero del suo tipo
    private boolean possoPassare(){
        boolean toccaStandard = !codaOccasionaleStandard.isEmpty() && sorpassiStandard >= MAX_SORPASSI && trovaCorsiaStandardLibera() != -1;
        boolean toccaVeloci = !codaOccasionaleVeloci.isEmpty() && sorpassiVeloci >= MAX_SORPASSI && trovaCorsiaVeloceLibera() != -1;
        return !toccaStandard && !toccaVeloci;
    }

    public synchronized void esci(int clienteId, int corsiaCodificata){
        if(corsiaCodificata >= M){
            int corsia = corsiaCodificata - M;
            corsieVeloci[corsia]--;
        } else {
            corsieStandard[corsiaCodificata]--;
        }
        Traccia.evento("ESCE", clienteId, corsiaCodificata); // non rimuovere: serve alla correzione
        notifyAll();
    }

    private int occupaCorsiaVeloce(int clienteId, int corsia){
        corsieVeloci[corsia]++;
        Traccia.evento("ENTRA", clienteId, corsia + M); // non rimuovere: serve alla correzione
        notifyAll();
        return corsia + M;
    }

    private int occupaCorsiaStandard(int clienteId, int corsia){
        corsieStandard[corsia]++;
        Traccia.evento("ENTRA", clienteId, corsia); // non rimuovere: serve alla correzione
        notifyAll();
        return corsia;
    }
}
