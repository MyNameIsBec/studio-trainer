# Esercizi - Monitor

[[Sistemi Operativi/Esercizi/Esercizi - Thread in C e Java|← Esercizi - Thread in C e Java]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Esercizi/Simulazione Prova Finale|Simulazione Prova Finale →]]

**Riferimento:** Esercitazione monitor
**Argomenti:** problemi classici risolti con monitor Java: aeroporto, barbiere, chiuse, biblioteca, pizzeria, cinema.

---

## Metodo generale

Per ogni esercizio:

1. **Individuare le risorse** contese e la loro capacità.
2. **Definire lo stato** del monitor (contatori, code, flag).
3. **Definire le condizioni di attesa** (`while`, mai `if`) e le notifiche (`notifyAll`).
4. **Prevenire deadlock**: ordine di acquisizione delle risorse, nessuna attesa circolare.
5. **Prevenire starvation**: priorità/aging o code FIFO esplicite.

---

## 1. Aeroporto

**Risorse:** 3 piste (uso esclusivo), 5 posti a terra.
**Regole:** un aereo deve ottenere una pista per atterrare/decollare; dopo l'atterraggio occupa un posto a terra; al decollo lo libera. Priorità all'atterraggio finché c'è spazio a terra.

```java
class Aeroporto {
    private int pisteLibere;
    private int postiTerra;
    private int attesaAtterraggio = 0;
    private int attesaDecollo = 0;

    public Aeroporto(int piste, int posti) {
        pisteLibere = piste;
        postiTerra = posti;
    }

    public synchronized void atterraggio(int id) throws InterruptedException {
        attesaAtterraggio++;
        // priorità all'atterraggio se c'è posto a terra
        while (pisteLibere == 0 || postiTerra == 0 ||
               (attesaDecollo > 0 && postiTerra == 0)) {
            wait();
        }
        attesaAtterraggio--;
        pisteLibere--;
        postiTerra--;
        System.out.println("Aereo " + id + " atterra");
    }

    public synchronized void fineAtterraggio() {
        pisteLibere++;
        notifyAll();
    }

    public synchronized void decollo(int id) throws InterruptedException {
        attesaDecollo++;
        // il decollo può procedere se c'è una pista e
        // o non ci sono aerei in attesa di atterraggio, o non c'è posto a terra
        while (pisteLibere == 0 ||
               (attesaAtterraggio > 0 && postiTerra > 0)) {
            wait();
        }
        attesaDecollo--;
        pisteLibere--;
        postiTerra++;   // libera il posto a terra
        System.out.println("Aereo " + id + " decolla");
    }

    public synchronized void fineDecollo() {
        pisteLibere++;
        notifyAll();
    }
}
```

**Deadlock/starvation:** non c'è attesa circolare (una sola risorsa per volta: pista, poi posto). La priorità all'atterraggio è limitata dal numero finito di posti: quando la pista a terra è piena, i decolli procedono. Per evitare starvation dei decolli si può usare un **aging** o alternare dopo N atterraggi.

---

## 2. Barbiere

**Risorse:** divano con `M` posti, `N` barbieri, una cassa.
**Regole:** i clienti si siedono se c'è posto, altrimenti aspettano in piedi; serviti in ordine di arrivo; dopo il taglio pagano alla cassa (un cliente alla volta).

```java
class Negozio {
    private final int M;
    private int postiDivano;
    private int inAttesa = 0;
    private boolean cassaOccupata = false;

    public Negozio(int M) { this.M = M; this.postiDivano = M; }

    public synchronized void entra(int id) throws InterruptedException {
        inAttesa++;
        while (postiDivano == 0) wait();
        inAttesa--;
        postiDivano--;
        System.out.println("Cliente " + id + " si siede");
    }

    public synchronized void fineTaglio() {
        postiDivano++;
        notifyAll();
    }

    public synchronized void paga(int id) throws InterruptedException {
        while (cassaOccupata) wait();
        cassaOccupata = true;
        System.out.println("Cliente " + id + " paga");
    }

    public synchronized void finePagamento() {
        cassaOccupata = false;
        notifyAll();
    }
}
```

- I barbieri prendono i clienti dalla coda del divano (FIFO) → si può usare una `LinkedList<Integer>`.
- La cassa è un **mutex** (un solo cliente).
- **Starvation**: i clienti in piedi potrebbero non trovare mai posto; si può usare una coda FIFO esplicita per l'ingresso.
- **Deadlock**: nessuna attesa circolare; il cliente non tiene il divano mentre paga? Se lo tenesse, potrebbe bloccare nuovi ingressi: rilasciare il posto prima di pagare.

---

## 3. Chiuse

**Risorse:** chiusa con capienza `MAX`, `N` canali a livelli d'acqua diversi.
**Regole:** un'imbarcazione entra quando il livello della chiusa è pari a quello del suo canale e c'è spazio; esce quando il livello è pari a quello del canale di destinazione; ordine FIFO per canale.

Modello:

```java
class Chiusa {
    private int capacita;
    private int occupati = 0;
    private int livelloCorrente;
    private final Map<Integer, Integer> livelloCanale;

    public synchronized void entra(int canale, int id) throws InterruptedException {
        while (livelloCorrente != livelloCanale.get(canale) || occupati == capacita)
            wait();
        occupati++;
    }

    public synchronized void esci(int canaleDestinazione, int id) {
        occupati--;
        // porta il livello al canale di destinazione (simulazione)
        livelloCorrente = livelloCanale.get(canaleDestinazione);
        notifyAll();
    }
}
```

- La coda FIFO per canale evita la starvation.
- Il cambio di livello è una risorsa condivisa: va protetto dal monitor.
- Attenzione: cambiare livello mentre ci sono imbarcazioni di altri canali può creare attese lunghe → politica di scheduling dei livelli.

---

## 4. Biblioteca

**Risorse:** copie limitate per libro, `M` tavoli, `N` stanze private.
**Regole:** il cliente entra, prende un libro se disponibile (altrimenti esce); preferisce una stanza privata, poi un tavolo; se non c'è posto attende; alla fine restituisce il libro e libera la postazione.

```java
class Biblioteca {
    private final Map<String, Integer> copie = new HashMap<>();
    private int tavoliLiberi, stanzeLibere;

    public synchronized boolean prendiLibro(String libro) {
        int n = copie.getOrDefault(libro, 0);
        if (n == 0) return false;
        copie.put(libro, n - 1);
        return true;
    }

    public synchronized void restituisciLibro(String libro) {
        copie.put(libro, copie.getOrDefault(libro, 0) + 1);
        notifyAll();
    }

    public synchronized void prendiPostazione() throws InterruptedException {
        while (stanzeLibere == 0 && tavoliLiberi == 0) wait();
        if (stanzeLibere > 0) stanzeLibere--;
        else tavoliLiberi--;
    }

    public synchronized void liberaPostazione(boolean stanza) {
        if (stanza) stanzeLibere++;
        else tavoliLiberi++;
        notifyAll();
    }
}
```

- **Preferenza** per le stanze: si controlla prima `stanzeLibere`.
- Possibile **starvation** dei tavoli se le stanze si liberano sempre; usare aging o code separate.

---

## 5. Pizzeria

**Risorse:** 3 forni, 5 postazioni di preparazione, 2 operatori.
**Fasi:** stesura (operatore 1, occupa postazione) → condimento (operatore 2, postazione ancora occupata) → cottura (operatore 2 mette in forno, libera postazione) → ritiro.

Modello a stati della postazione (suggerimento della traccia):

- `0` = libera;
- `-clientID` = impasto steso;
- `+clientID` = pizza condita.

Punti chiave:

- L'operatore 1 attende una postazione libera (`0`), la occupa con `-id` e stende.
- L'operatore 2 cerca una postazione con `-id`, condisce, la marca `+id`.
- Poi cerca un forno libero, mette la pizza, libera la postazione (`0`).
- Il cliente attende che la sua pizza sia pronta (`+id` in forno → cotta).
- **Deadlock**: evitare di tenere la postazione mentre si attende il forno (rilasciarla dopo aver messo in forno).
- **Starvation**: code FIFO per postazioni, forni e ordini.

```java
class Pizzeria {
    private int[] postazioni;     // 0, -id, +id
    private boolean[] forni;      // true = occupato
    private int ordiniInAttesa = 0;

    public synchronized void stendi(int id) throws InterruptedException {
        while (!postazioneLibera()) wait();
        int p = postazioneLibera();
        postazioni[p] = -id;
    }

    public synchronized void condisci(int id) throws InterruptedException {
        while (!esiste(-id)) wait();
        int p = esiste(-id);
        postazioni[p] = +id;
        notifyAll();
    }

    public synchronized void inforna(int id) throws InterruptedException {
        while (!esiste(+id) || !fornoLibero()) wait();
        int p = esiste(+id);
        int f = fornoLibero();
        forni[f] = true;
        postazioni[p] = 0;      // libera la postazione
        notifyAll();
    }

    public synchronized void sforna(int id) {
        // marca il forno come pronto e notifica il cliente
        notifyAll();
    }
}
```

---

## 6. Cinema

**Risorse:** 4 zone con `N` posti ciascuna, code con max `MAX` clienti, fidelity card (fino a 4 biglietti).
**Regole:** il cliente attende nella coda della zona se ci sono meno di `MAX` clienti, altrimenti va via; al suo turno compra 1 biglietto (4 se fidelity) se disponibili.

```java
class Cinema {
    private final int[] posti = new int[4];
    private final int[] inCoda = new int[4];
    private static final int MAX = 10;

    public synchronized boolean entraInCoda(int zona) {
        if (inCoda[zona] >= MAX) return false;
        inCoda[zona]++;
        return true;
    }

    public synchronized int compra(int zona, int quanti) {
        inCoda[zona]--;
        int acquistati = Math.min(quanti, posti[zona]);
        posti[zona] -= acquistati;
        notifyAll();
        return acquistati;
    }
}
```

- `inCoda` limita gli accessi; se la coda è piena il cliente esce.
- La fidelity card aumenta la quantità richiesta, ma si compra solo ciò che è disponibile.
- **Starvation**: code FIFO per zona; **deadlock**: nessuna risorsa tenuta mentre si attende.

---

## Riepilogo

- Monitor = dati condivisi + procedure sincronizzate.
- Sempre `while` attorno a `wait()`; `notifyAll()` per evitare risvegli persi.
- Identificare risorse, capacità, condizioni di attesa e politiche anti-starvation.
- Evitare di tenere una risorsa mentre se ne attende un'altra (deadlock).
