# Pthread: thread, mutex, condition variable

*Dalle note: 04 § 4.5 POSIX e Pthread; 11 § 11.1.1 (while attorno a wait). Le funzioni sono quelle di man 3. Compila con `gcc -Wall -pthread`.*

## Funzioni

| Funzione | A cosa serve |
|---|---|
| `pthread_create(&t, NULL, f, arg)` | avvia `void *f(void *arg)` |
| `pthread_join(t, &ris)` | attende il thread; `ris` è `void *` (o `NULL`) |
| `pthread_mutex_lock(&m)` / `unlock` | sezione critica |
| `pthread_cond_wait(&c, &m)` | rilascia `m`, dorme, la riprende al risveglio |
| `pthread_cond_signal(&c)` / `broadcast` | sveglia uno / tutti |

Inizializzazione: `PTHREAD_MUTEX_INITIALIZER`, `PTHREAD_COND_INITIALIZER`.

## Argomenti e risultato

```c
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

struct Arg { int da, a; };

void *somma(void *arg) {
    struct Arg *p = arg;
    int *tot = malloc(sizeof *tot);       /* sull'heap: resta dopo il return */
    *tot = 0;
    for (int i = p->da; i <= p->a; i++) *tot += i;
    return tot;
}

int main(void) {
    pthread_t t[2];
    struct Arg a[2] = { { 1, 50 }, { 51, 100 } };   /* una per thread */
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, somma, &a[i]);
    int totale = 0;
    for (int i = 0; i < 2; i++) {
        void *r;
        pthread_join(t[i], &r);
        totale += *(int *)r;
        free(r);
    }
    printf("%d\n", totale);               /* 5050 */
    return 0;
}
```

## Mutex e condizione: alternanza

```c
#include <pthread.h>
#include <stdio.h>

static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
static int turno = 0;

void *gioca(void *arg) {
    int io = *(int *)arg;
    for (int i = 0; i < 3; i++) {
        pthread_mutex_lock(&m);
        while (turno != io) pthread_cond_wait(&cv, &m);   /* while, mai if */
        printf("%s ", io == 0 ? "ping" : "pong");
        turno = 1 - io;
        pthread_cond_broadcast(&cv);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

int main(void) {
    pthread_t a, b;
    int zero = 0, uno = 1;
    pthread_create(&a, NULL, gioca, &zero);
    pthread_create(&b, NULL, gioca, &uno);
    pthread_join(a, NULL);
    pthread_join(b, NULL);
    printf("\n");
    return 0;
}
```

## Errori tipici

- Passare `&i` del ciclo: quando il thread legge, `i` è già cambiata. Usa un array di argomenti.
- Restituire l'indirizzo di una variabile locale.
- Stampare il risultato prima del `join`; uscire da `main` senza `join` termina tutti i thread.
- `*n++` sposta il puntatore: per incrementare il valore scrivi `(*n)++`.
- `break`/`return` con la mutex ancora presa.
