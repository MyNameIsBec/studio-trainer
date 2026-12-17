#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static long long totale = 0;                       /* variabile condivisa da tutti i thread */
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;

struct Blocco { long long da, a; };                /* estremi inclusi */

void *somma(void *arg) {
    struct Blocco *b = arg;
    for (long long i = b->da; i <= b->a; i++) {
        pthread_mutex_lock(&m);
        totale += i;                               /* sezione critica: lettura, somma e scrittura insieme */
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 3 || atoi(argv[1]) < 1 || atoll(argv[2]) < 1) {
        fprintf(stderr, "uso: %s T N\n", argv[0]);
        return 1;
    }
    int T = atoi(argv[1]);
    long long N = atoll(argv[2]);
    pthread_t *t = malloc(T * sizeof *t);
    struct Blocco *b = malloc(T * sizeof *b);
    long long passo = N / T;
    for (int k = 0; k < T; k++) {
        b[k].da = k * passo + 1;
        b[k].a = (k == T - 1) ? N : (k + 1) * passo;   /* l'ultimo blocco assorbe il resto */
        pthread_create(&t[k], NULL, somma, &b[k]);
    }
    for (int k = 0; k < T; k++) pthread_join(t[k], NULL);
    printf("Somma: %lld\n", totale);
    free(t);
    free(b);
    return 0;
}
