public class Piscina {
    // TODO: lo stato del monitor (quanti nuotatori in ogni corsia, le code di attesa)

    /** M corsie standard da C1 posti e N corsie veloci da C2 posti. */
    public Piscina(int M, int N, int C1, int C2) {
        // TODO
    }

    /** Restituisce la corsia assegnata: da 0 a M-1 le standard, da M a M+N-1 le veloci. */
    public synchronized int entra(int clienteId, boolean abbonato, boolean preferisceVeloce) throws InterruptedException {
        Traccia.evento("RICHIESTA", clienteId, abbonato ? 1 : 0, preferisceVeloce ? 1 : 0); // non rimuovere: serve alla correzione
        int corsia = 0; // TODO: attendi il turno e scegli una corsia con un posto libero
        Traccia.evento("ENTRA", clienteId, corsia); // non rimuovere: serve alla correzione
        return corsia;
    }

    public synchronized void esci(int clienteId, int corsiaCodificata) {
        // TODO: libera il posto e sveglia chi attende
        Traccia.evento("ESCE", clienteId, corsiaCodificata); // non rimuovere: serve alla correzione
    }
}
