#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static int *A;
static int n;
static int sommaPari = 0, sommaDispari = 0;

void *pari(void *arg) {
    (void)arg;
    // TODO: somma gli elementi di A in posizione pari
    return NULL;
}

void *dispari(void *arg) {
    (void)arg;
    // TODO: somma gli elementi di A in posizione dispari
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    n = argc - 1;
    A = malloc(n * sizeof *A);
    for (int i = 0; i < n; i++) A[i] = atoi(argv[i + 1]);
    // TODO: crea i due thread, attendili con pthread_join e stampa il risultato
    free(A);
    return 0;
}
