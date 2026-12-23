public class CheckIn {
    private int assistiteLibere;
    private int selfDropLibere;
    private int gruppiInAttesa = 0;
    private int grandiInAttesa = 0;

    public CheckIn(int n) {
        assistiteLibere = n / 2;
        selfDropLibere = n - assistiteLibere; // con n dispari quella in più è self-drop
    }

    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id) throws InterruptedException {
        int tipo = gruppo ? 0 : grande ? 1 : 2;
        int classe = Math.max(1, tipo); // errore: gruppi e bagagli grandi hanno la stessa precedenza
        Traccia.evento("RICHIESTA", id, tipo); // non rimuovere: serve alla correzione
        if (classe == 0) gruppiInAttesa++;
        if (classe == 1) grandiInAttesa++;
        // prima i gruppi, poi i bagagli grandi, poi gli ordinari
        while (assistiteLibere == 0
                || (classe > 0 && gruppiInAttesa > 0)
                || (classe > 1 && grandiInAttesa > 0)) {
            wait();
        }
        if (classe == 0) gruppiInAttesa--;
        if (classe == 1) grandiInAttesa--;
        assistiteLibere--;
        Traccia.evento("ASSISTITO", id, tipo); // non rimuovere: serve alla correzione
        notifyAll(); // chi mi cedeva il passo può avere un'altra postazione libera
    }

    public synchronized void richiediSelfDrop(int id) throws InterruptedException {
        Traccia.evento("RICHIESTA", id, 3); // non rimuovere: serve alla correzione
        while (selfDropLibere == 0) wait();
        selfDropLibere--;
        Traccia.evento("SELFDROP", id); // non rimuovere: serve alla correzione
    }

    public synchronized void rilasciaAssistito() {
        assistiteLibere++;
        Traccia.evento("RILASCIO_A", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }

    public synchronized void rilasciaSelfDrop() {
        selfDropLibere++;
        Traccia.evento("RILASCIO_S", -1); // non rimuovere: serve alla correzione
        notifyAll();
    }
}
