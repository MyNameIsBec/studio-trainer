#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include "conta.h"

/* main fornito: due thread eseguono conta() sulla stessa stringa, uno per le lettere e uno per le cifre. */
int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    ArgConta a[2] = { { argv[1], 0 }, { argv[1], 1 } };
    pthread_t t[2];
    char testo[2][32] = { "nessun risultato", "nessun risultato" };
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, conta, &a[i]);
    for (int i = 0; i < 2; i++) {
        void *r = NULL;
        pthread_join(t[i], &r);
        if (r != NULL) snprintf(testo[i], sizeof testo[i], "%d", *(int *)r);
        free(r);
    }
    printf("Lettere: %s, Numeri: %s\n", testo[0], testo[1]);
    return 0;
}
