# Esercizi - Thread in C e Java

[[Sistemi Operativi/Esercizi/Esercizi - Scripting|← Esercizi - Scripting]] | [[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Esercizi/Esercizi - Monitor|Esercizi - Monitor →]]

**Riferimento:** Esercitazione thread (04a)
**Argomenti:** somma pari/dispari, generazione alternata di stringa, determinante 3×3 con Sarrus, in C (Pthreads) e Java.

---

## Esercizio 1 — Somma di posizioni pari e dispari

**Traccia:** dato un array `A` di `n` interi, usare due thread per calcolare la somma degli elementi in posizione pari e dispari.

### C (Pthreads)

```c
#include <pthread.h>
#include <stdio.h>

#define N 8
int A[N] = {1, 2, 3, 4, 5, 6, 7, 8};
int sommaPari = 0, sommaDispari = 0;

void *pari(void *arg) {
    for (int i = 0; i < N; i += 2) sommaPari += A[i];
    return NULL;
}

void *dispari(void *arg) {
    for (int i = 1; i < N; i += 2) sommaDispari += A[i];
    return NULL;
}

int main(void) {
    pthread_t t1, t2;
    pthread_create(&t1, NULL, pari, NULL);
    pthread_create(&t2, NULL, dispari, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Pari: %d, Dispari: %d\n", sommaPari, sommaDispari);
    return 0;
}
```

### Java

```java
public class SommaPosizioni {
    static int[] A = {1, 2, 3, 4, 5, 6, 7, 8};
    static int sommaPari = 0, sommaDispari = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread t1 = new Thread(() -> {
            for (int i = 0; i < A.length; i += 2) sommaPari += A[i];
        });
        Thread t2 = new Thread(() -> {
            for (int i = 1; i < A.length; i += 2) sommaDispari += A[i];
        });
        t1.start(); t2.start();
        t1.join(); t2.join();
        System.out.println("Pari: " + sommaPari + ", Dispari: " + sommaDispari);
    }
}
```

> In Java le variabili `static` modificate da thread diversi andrebbero protette, ma qui ogni thread scrive una variabile distinta.

## Esercizio 2 — Stringa alternata

**Traccia:** due thread generano una stringa di `N` caratteri; il thread A scrive cifre `[0,9]`, il thread B lettere `[a,z]`; i valori devono comparire **alternati** (es. `15ad36gt78`).

### C (Pthreads + mutex e condition variable)

```c
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

#define N 10

pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
char out[N + 1];
int turno = 0;   // 0 = thread A, 1 = thread B
int idx = 0;

void *threadA(void *arg) {
    while (1) {
        pthread_mutex_lock(&m);
        while (turno != 0 && idx < N) pthread_cond_wait(&cv, &m);
        if (idx >= N) { pthread_mutex_unlock(&m); break; }
        out[idx++] = '0' + rand() % 10;
        turno = 1;
        pthread_cond_broadcast(&cv);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

void *threadB(void *arg) {
    while (1) {
        pthread_mutex_lock(&m);
        while (turno != 1 && idx < N) pthread_cond_wait(&cv, &m);
        if (idx >= N) { pthread_mutex_unlock(&m); break; }
        out[idx++] = 'a' + rand() % 26;
        turno = 0;
        pthread_cond_broadcast(&cv);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

int main(void) {
    srand(time(NULL));
    pthread_t a, b;
    pthread_create(&a, NULL, threadA, NULL);
    pthread_create(&b, NULL, threadB, NULL);
    pthread_join(a, NULL);
    pthread_join(b, NULL);
    out[N] = '\0';
    printf("%s\n", out);
    return 0;
}
```

### Java

```java
public class StringaAlternata {
    static final int N = 10;
    static char[] out = new char[N];
    static int idx = 0;
    static int turno = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread a = new Thread(() -> {
            while (true) {
                synchronized (StringaAlternata.class) {
                    while (turno != 0 && idx < N) {
                        try { StringaAlternata.class.wait(); }
                        catch (InterruptedException e) { return; }
                    }
                    if (idx >= N) return;
                    out[idx++] = (char) ('0' + (int)(Math.random() * 10));
                    turno = 1;
                    StringaAlternata.class.notifyAll();
                }
            }
        });
        Thread b = new Thread(() -> {
            while (true) {
                synchronized (StringaAlternata.class) {
                    while (turno != 1 && idx < N) {
                        try { StringaAlternata.class.wait(); }
                        catch (InterruptedException e) { return; }
                    }
                    if (idx >= N) return;
                    out[idx++] = (char) ('a' + (int)(Math.random() * 26));
                    turno = 0;
                    StringaAlternata.class.notifyAll();
                }
            }
        });
        a.start(); b.start(); a.join(); b.join();
        System.out.println(new String(out));
    }
}
```

## Esercizio 3 — Determinante 3×3 con Sarrus

**Traccia:** calcolare il determinante di una matrice 3×3 con la regola di Sarrus usando due thread: uno somma i prodotti delle diagonali principali, l'altro quelli delle diagonali secondarie.

### Regola di Sarrus

```
| a b c |
| d e f | = aei + bfg + cdh - ceg - bdi - afh
| g h i |
```

### C

```c
#include <pthread.h>
#include <stdio.h>

int M[3][3] = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
int sommaPrincipale = 0, sommaSecondaria = 0;

void *principale(void *arg) {
    sommaPrincipale = M[0][0]*M[1][1]*M[2][2]
                    + M[0][1]*M[1][2]*M[2][0]
                    + M[0][2]*M[1][0]*M[2][1];
    return NULL;
}

void *secondaria(void *arg) {
    sommaSecondaria = M[0][2]*M[1][1]*M[2][0]
                    + M[0][1]*M[1][0]*M[2][2]
                    + M[0][0]*M[1][2]*M[2][1];
    return NULL;
}

int main(void) {
    pthread_t t1, t2;
    pthread_create(&t1, NULL, principale, NULL);
    pthread_create(&t2, NULL, secondaria, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Determinante: %d\n", sommaPrincipale - sommaSecondaria);
    return 0;
}
```

### Java

```java
public class Determinante {
    static int[][] M = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    static int principale = 0, secondaria = 0;

    public static void main(String[] args) throws InterruptedException {
        Thread t1 = new Thread(() -> {
            principale = M[0][0]*M[1][1]*M[2][2]
                       + M[0][1]*M[1][2]*M[2][0]
                       + M[0][2]*M[1][0]*M[2][1];
        });
        Thread t2 = new Thread(() -> {
            secondaria = M[0][2]*M[1][1]*M[2][0]
                       + M[0][1]*M[1][0]*M[2][2]
                       + M[0][0]*M[1][2]*M[2][1];
        });
        t1.start(); t2.start();
        t1.join(); t2.join();
        System.out.println("Determinante: " + (principale - secondaria));
    }
}
```

## Riepilogo

- In C: `pthread_create`, `pthread_join`; per l'alternanza servono mutex + condition variable.
- In Java: `Thread`, `Runnable`, `start`, `join`; per l'alternanza `synchronized` + `wait`/`notifyAll`.
- La regola di Sarrus si divide naturalmente in due somme indipendenti → due thread.
- Attenzione a: terminazione dei thread, `while` attorno a `wait`, assenza di deadlock.
