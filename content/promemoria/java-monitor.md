# Thread e monitor in Java

*Dalle note: 04 § Thread in Java; 09 § 9.1.1; 11 § 11.2 Monitor Java.*

## Thread

| Cosa | Come |
|---|---|
| creare | `new Thread(() -> { … })`, oppure `extends Thread` / `implements Runnable` con `run()` |
| avviare | `t.start()` (`t.run()` eseguirebbe nel thread chiamante) |
| attendere | `t.join()` (lancia `InterruptedException`) |

```java
public class DueThread {
    static int pari = 0, dispari = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread a = new Thread(() -> { for (int i = 0; i <= 10; i += 2) pari += i; });
        Thread b = new Thread(() -> { for (int i = 1; i <= 10; i += 2) dispari += i; });
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(pari + " " + dispari);
    }
}
```

## Monitor

Un solo thread alla volta esegue i metodi `synchronized` di un oggetto. `wait()` rilascia il monitor e dorme; `notify()` sveglia un thread, `notifyAll()` tutti (signal-and-continue: chi segnala tiene il monitor finché esce).

```java
public class Deposito {
    private final int[] dati = new int[4];
    private int count = 0, in = 0, out = 0;

    public synchronized void produci(int v) throws InterruptedException {
        while (count == dati.length) wait();
        dati[in] = v;
        in = (in + 1) % dati.length;
        count++;
        notifyAll();
    }

    public synchronized int consuma() throws InterruptedException {
        while (count == 0) wait();
        int v = dati[out];
        out = (out + 1) % dati.length;
        count--;
        notifyAll();
        return v;
    }

    public static void main(String[] args) throws InterruptedException {
        Deposito d = new Deposito();
        Thread p = new Thread(() -> {
            try {
                for (int i = 1; i <= 10; i++) d.produci(i);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        p.start();
        int somma = 0;
        for (int i = 0; i < 10; i++) somma += d.consuma();
        p.join();
        System.out.println(somma);      // 55
    }
}
```

Blocco su un oggetto: `synchronized (lock) { while (!cond) lock.wait(); …; lock.notifyAll(); }`.

## Errori tipici

- `if` al posto di `while` attorno a `wait()`: al risveglio la condizione può essere di nuovo falsa.
- `wait`/`notify` fuori da `synchronized`, o su un oggetto diverso: `IllegalMonitorStateException`.
- `notify()` quando attendono thread con condizioni diverse: può svegliare quello sbagliato.
- Modificare lo stato senza `notifyAll()`: qualcuno resta in attesa per sempre.
- Lambda: `InterruptedException` va gestita dentro, con `try`/`catch`.
