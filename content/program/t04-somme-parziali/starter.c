#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static long long totale = 0;                       /* variabile condivisa da tutti i thread */
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;

struct Blocco { long long da, a; };                /* estremi inclusi */

void *somma(void *arg) {
    struct Blocco *b = arg;
    (void)b;
    // TODO: Somma in totale i numeri del blocco, senza perdere aggiornamenti
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 3 || atoi(argv[1]) < 1 || atoll(argv[2]) < 1) {
        fprintf(stderr, "uso: %s T N\n", argv[0]);
        return 1;
    }
    // TODO: Dividi 1..N in T blocchi contigui, uno per thread, e stampa la somma
    printf("Somma: %lld\n", totale);
    return 0;
}
