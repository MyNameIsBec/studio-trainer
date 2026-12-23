#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static int M[3][3];
static int sommaPrincipale = 0, sommaSecondaria = 0;

void *principale(void *arg) {
    (void)arg;
    // TODO: Somma dei prodotti delle diagonali principali
    return NULL;
}

void *secondaria(void *arg) {
    (void)arg;
    // TODO: Somma dei prodotti delle diagonali secondarie
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 10) {
        fprintf(stderr, "uso: %s a b c d e f g h i\n", argv[0]);
        return 1;
    }
    for (int i = 0; i < 9; i++) M[i / 3][i % 3] = atoi(argv[i + 1]);
    // TODO: Fai calcolare le due somme a due thread e stampa il determinante
    printf("Determinante: %d\n", sommaPrincipale - sommaSecondaria);
    return 0;
}
