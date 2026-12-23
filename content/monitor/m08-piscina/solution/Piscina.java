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

    private int abbonatiConsecutivi = 0;
    private final int MAX_ABBONATI_CONSECUTIVI = 3;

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

    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce){
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        if(abbonato){
            int corsia;
            if(codaAbbonati.isEmpty()){
                if(preferisceVeloce){
                    corsia = trovaCorsiaVeloceLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaVeloce(clienteId, corsia);
                    }
                    corsia = trovaCorsiaStandardLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaStandard(clienteId, corsia);
                    }
                }else{
                    corsia = trovaCorsiaStandardLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaStandard(clienteId, corsia);
                    }
                    corsia = trovaCorsiaVeloceLibera();
                    if(corsia != -1){
                        abbonatiConsecutivi++;
                        return occupaCorsiaVeloce(clienteId, corsia);
                    }
                }
            }

            codaAbbonati.addLast(clienteId);
            while(true){
                boolean possoPassare = (abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || (codaOccasionaleVeloci.isEmpty() && codaOccasionaleStandard.isEmpty());
                if(codaAbbonati.peek() == clienteId){
                    if(preferisceVeloce){
                        corsia = trovaCorsiaVeloceLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaVeloce(clienteId, corsia);
                        }
                        corsia = trovaCorsiaStandardLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaStandard(clienteId, corsia);
                        }
                    }else{
                        corsia = trovaCorsiaStandardLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaStandard(clienteId, corsia);
                        }
                        corsia = trovaCorsiaVeloceLibera();
                        if(corsia != -1){
                            codaAbbonati.remove(0);
                            abbonatiConsecutivi++;
                            return occupaCorsiaVeloce(clienteId, corsia);
                        }
                    }
                }
                try {
                    wait();
                } catch (InterruptedException e) {
                    e.printStackTrace();
                }
            }
        }else{
        //CLIENTE OCCASIONALE
            if(preferisceVeloce){
                codaOccasionaleVeloci.addLast(clienteId);

                while(codaOccasionaleVeloci.peek() != clienteId || (!codaAbbonati.isEmpty() && abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || trovaCorsiaVeloceLibera() == -1){
                    try{
                        wait();
                    }catch(InterruptedException e){
                        e.printStackTrace();
                    }
                }
                codaOccasionaleVeloci.remove(0);
                abbonatiConsecutivi = 0;
                int corsia = trovaCorsiaVeloceLibera();
                return occupaCorsiaVeloce(clienteId, corsia);
            }else{
                codaOccasionaleStandard.addLast(clienteId);

                while(codaOccasionaleStandard.peek() != clienteId || (!codaAbbonati.isEmpty() && abbonatiConsecutivi < MAX_ABBONATI_CONSECUTIVI) || trovaCorsiaStandardLibera() == -1){
                    try{
                        wait();
                    }catch(InterruptedException e){
                        e.printStackTrace();
                    }
                }
                codaOccasionaleStandard.remove(0);
                abbonatiConsecutivi = 0;
                int corsia = trovaCorsiaStandardLibera();
                return occupaCorsiaStandard(clienteId, corsia);
            }

        }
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
