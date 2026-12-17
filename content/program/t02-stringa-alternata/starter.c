#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
static char *out;
static int N;
static int turno = 0;   /* 0 = thread A (cifre), 1 = thread B (lettere) */
static int idx = 0;

void *threadA(void *arg) {
    (void)arg;
    // TODO: finché idx < N, attendi il tuo turno (while + pthread_cond_wait), scrivi una cifra, passa il turno
    return NULL;
}

void *threadB(void *arg) {
    (void)arg;
    // TODO: come threadA, ma scrive lettere minuscole
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2 || atoi(argv[1]) < 1) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    N = atoi(argv[1]);
    out = malloc(N + 1);
    srand(time(NULL));
    // TODO: crea i due thread, attendili e stampa la stringa
    out[0] = '\0';
    printf("%s\n", out);
    free(out);
    return 0;
}
