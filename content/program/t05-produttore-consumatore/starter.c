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
    // TODO: Inserisci nel buffer circolare i valori da 1 a N
    return NULL;
}

void *consumatore(void *arg) {
    (void)arg;
    // TODO: Preleva N valori dal buffer e stampa "Consumato: v"
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2 || atoi(argv[1]) < 1) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    N = atoi(argv[1]);
    // TODO: Esegui produttore e consumatore
    return 0;
}
