# Simulazione Prova Finale

[[Sistemi Operativi/Esercizi/Esercizi - Monitor|← Esercizi - Monitor]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Esercizi/Esami Passati|Esami Passati →]]

**Riferimento:** Simulazione prova finale A (90 minuti)
**Argomenti:** monitor per check-in aeroporto, script bash, scheduling con/senza preemption e code multilivello.

---

## Quesito 1 — Check-in aeroporto (monitor Java)

**Scenario:** `N` postazioni divise in parti uguali tra **check-in assistito** e **self-drop**.
- Bagaglio **ordinario**: può usare entrambe.
- Bagaglio **grande**: solo check-in assistito.
- I **gruppi** non possono usare self-drop e hanno **priorità maggiore**.

### Modello

```java
class CheckIn {
    private int assistiteLibere;
    private int selfDropLibere;

    private int gruppiInAttesa = 0;
    private int ordinariInAttesa = 0;
    private int grandiInAttesa = 0;
    private int selfDropInAttesa = 0;

    public CheckIn(int n) {
        assistiteLibere = n / 2;
        selfDropLibere = n - assistiteLibere;
    }

    // gruppo o bagaglio grande -> solo assistito
    // ordinario -> assistito o self-drop
    public synchronized void richiediAssistito(boolean gruppo, boolean grande, int id)
            throws InterruptedException {
        if (gruppo) gruppiInAttesa++;
        else if (grande) grandiInAttesa++;
        else ordinariInAttesa++;

        // priorità ai gruppi; poi grandi; poi ordinari
        while (assistiteLibere == 0 ||
               (gruppiInAttesa > 0 && !gruppo) ||
               (!gruppo && !grande && grandiInAttesa > 0)) {
            wait();
        }

        if (gruppo) gruppiInAttesa--;
        else if (grande) grandiInAttesa--;
        else ordinariInAttesa--;

        assistiteLibere--;
        System.out.println("Passeggero " + id + " al check-in assistito");
    }

    public synchronized void richiediSelfDrop(int id) throws InterruptedException {
        selfDropInAttesa++;
        while (selfDropLibere == 0) wait();
        selfDropInAttesa--;
        selfDropLibere--;
        System.out.println("Passeggero " + id + " al self-drop");
    }

    public synchronized void rilasciaAssistito() {
        assistiteLibere++;
        notifyAll();
    }

    public synchronized void rilasciaSelfDrop() {
        selfDropLibere++;
        notifyAll();
    }
}
```

### Discussione

- **Sincronizzazione**: un solo passeggero per postazione; le postazioni sono contatori protetti dal monitor.
- **Priorità**: i gruppi entrano prima degli altri sull'assistito; un ordinario può usare il self-drop.
- **Starvation**: con sole priorità rigide, gli ordinari/grandi potrebbero attendere all'infinito se arrivano sempre gruppi. Rimedio: **aging** (aumentare la priorità di chi attende) o **quota** (dopo K gruppi, far passare un ordinario).
- **Deadlock**: non c'è attesa circolare (ogni passeggero attende una sola risorsa e non ne detiene altre). Se un passeggero occupasse una postazione mentre ne attende un'altra, si potrebbe creare deadlock: evitare.
- I bagagli grandi non possono usare self-drop → la condizione `selfDrop` non li considera mai.

---

## Quesito 2 — Script bash

**Traccia:** data una cartella, per ogni file scrivere il nome seguito dai numeri di riga che contengono `@`. Controlli appropriati sull'input.

```bash
#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 directory"
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory"
    exit 1
fi

for file in "$1"/*; do
    [ -f "$file" ] || continue
    echo "== $file =="
    grep -n "@" "$file" | cut -d: -f1
done
```

- `grep -n` restituisce `numero:riga`; `cut -d: -f1` estrae solo il numero.
- `[ -f "$file" ]` salta le sottodirectory.
- Controlli: numero argomenti, esistenza e tipo della directory.

### Variante che stampa `file: riga`

```bash
for file in "$1"/*; do
    [ -f "$file" ] || continue
    while IFS=: read -r n _; do
        echo "$file: $n"
    done < <(grep -n "@" "$file")
done
```

---

## Quesito 3 — Scheduling con e senza preemption

### Senza preemption (cooperativo)

**Pro:**

- Basso overhead: nessun context switch forzato.
- Semplicità e stato coerente (nessuna preemption a metà di una sezione critica).
- Tempi prevedibili per processi lunghi.

**Contro:**

- Un processo lungo o bloccato può monopolizzare la CPU (**effetto convoglio**).
- Scarsa reattività per processi interattivi.
- Un processo in loop infinito blocca il sistema.

### Con preemption

**Pro:**

- Buona reattività e equità (time slice).
- I processi interattivi e I/O-bound non vengono penalizzati.
- Migliore distribuzione della CPU su più processi.

**Contro:**

- Overhead di context switch.
- Possibili problemi di consistenza sui dati condivisi (race condition) se la preemption avviene in sezioni critiche.
- Politiche più complesse.

### Code multilivello a retroazione

- Più code con priorità decrescente; i processi entrano nella coda più alta.
- Se un processo usa tutto il suo quanto senza bloccarsi, viene **declassato** a una coda inferiore (penalizzazione dei processi CPU-bound).
- I processi **I/O-bound** si bloccano spesso, quindi restano nelle code alte → priorità e reattività.
- I processi **processor-bound** scendono nelle code basse → meno priorità, ma non starvation grazie all'**aging**.
- Ogni coda usa normalmente Round-Robin; i parametri (numero code, quanti, soglie di declassamento) determinano il comportamento.
- Vantaggio: adattamento automatico al comportamento del processo, senza conoscerlo a priori.

---

## Riepilogo

- Monitor: stato + condizioni + `wait`/`notifyAll`; attenzione a starvation e deadlock.
- Script: validare sempre input, usare `grep -n` e `cut` per i numeri di riga.
- Scheduling: la preemption migliora reattività a costo di overhead; le code multilivello distinguono I/O-bound (code alte) da CPU-bound (code basse).
