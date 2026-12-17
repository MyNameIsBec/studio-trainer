#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include "multipli.h"

/* main fornito: l'array arriva dalla riga di comando, due thread eseguono modifica() in concorrenza. */
int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    int n = argc - 1;
    int *v = malloc(n * sizeof *v);
    for (int i = 0; i < n; i++) v[i] = atoi(argv[i + 1]);

    ArgMultipli a[2] = { { v, n, 15 }, { v, n, 3 } };
    pthread_t t[2];
    int *res[2] = { NULL, NULL };
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, modifica, &a[i]);
    for (int i = 0; i < 2; i++) {
        void *r = NULL;
        pthread_join(t[i], &r);
        res[i] = r;
    }

    printf("Array:");
    for (int i = 0; i < n; i++) printf(" %d", v[i]);
    printf("\n");
    for (int i = 0; i < 2; i++) {
        if (res[i] != NULL) printf("Modificati (%d): %d\n", a[i].divisore, *res[i]);
        else printf("Modificati (%d): nessun risultato\n", a[i].divisore);
        free(res[i]);
    }
    free(v);
    return 0;
}
