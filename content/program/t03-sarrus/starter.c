#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static int M[3][3];
static int sommaPrincipale = 0, sommaSecondaria = 0;

void *principale(void *arg) {
    (void)arg;
    // TODO: somma dei prodotti delle diagonali principali (aei + bfg + cdh)
    return NULL;
}

void *secondaria(void *arg) {
    (void)arg;
    // TODO: somma dei prodotti delle diagonali secondarie (ceg + bdi + afh)
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 10) {
        fprintf(stderr, "uso: %s a b c d e f g h i\n", argv[0]);
        return 1;
    }
    for (int i = 0; i < 9; i++) M[i / 3][i % 3] = atoi(argv[i + 1]);
    // TODO: crea i due thread, attendili con pthread_join e stampa il determinante
    printf("Determinante: %d\n", sommaPrincipale - sommaSecondaria);
    return 0;
}
