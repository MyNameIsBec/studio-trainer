#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "trasforma.h"

/* main fornito: due thread eseguono trasforma() sulla stessa stringa, uno per modo. */
int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    char *s = strdup(argv[1]);
    ArgTrasforma a[2] = { { s, 0 }, { s, 1 } };
    pthread_t t[2];
    int *res[2] = { NULL, NULL };
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, trasforma, &a[i]);
    for (int i = 0; i < 2; i++) {
        void *r = NULL;
        pthread_join(t[i], &r);
        res[i] = r;
    }

    printf("Stringa: %s\n", s);
    const char *nome[2] = { "a-l", "M-Z" };
    for (int i = 0; i < 2; i++) {
        if (res[i] != NULL) printf("Modificati (%s): %d\n", nome[i], *res[i]);
        else printf("Modificati (%s): nessun risultato\n", nome[i]);
        free(res[i]);
    }
    free(s);
    return 0;
}
