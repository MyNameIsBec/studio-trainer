#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static int *A;
static int n;
static int sommaPari = 0, sommaDispari = 0;

void *pari(void *arg) {
    (void)arg;
    for (int i = 0; i < n; i += 2) sommaPari += A[i];
    return NULL;
}

void *dispari(void *arg) {
    (void)arg;
    for (int i = 1; i < n; i += 2) sommaDispari += A[i];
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

    pthread_t t1, t2;
    pthread_create(&t1, NULL, pari, NULL);
    pthread_create(&t2, NULL, dispari, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Pari: %d, Dispari: %d\n", sommaPari, sommaDispari);
    free(A);
    return 0;
}
