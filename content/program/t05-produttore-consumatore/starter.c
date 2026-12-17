#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

#define DIM 4

static int buf[DIM];
static int in = 0, out = 0, count = 0;
static int N;
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t nonPieno = PTHREAD_COND_INITIALIZER;
static pthread_cond_t nonVuoto = PTHREAD_COND_INITIALIZER;

void *produttore(void *arg) {
    (void)arg;
    // TODO: per i = 1..N inserisci i nel buffer circolare; se è pieno attendi con while + pthread_cond_wait
    return NULL;
}

void *consumatore(void *arg) {
    (void)arg;
    // TODO: N volte preleva dal buffer (se è vuoto attendi) e stampa "Consumato: v"
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2 || atoi(argv[1]) < 1) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    N = atoi(argv[1]);
    // TODO: crea produttore e consumatore e attendili con pthread_join
    return 0;
}
