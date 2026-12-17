#include <stdlib.h>
#include "multipli.h"

void *modifica(void *arg) {
    ArgMultipli *a = (ArgMultipli *)arg;           /* l'input arriva come void *: cast all'inizio */
    int *modificati = malloc(sizeof *modificati);  /* sull'heap: una variabile locale sparirebbe al ritorno */
    if (modificati == NULL) return NULL;
    *modificati = 0;
    for (int i = 0; i < a->n; i++) {
        int x = a->v[i];
        if (a->divisore == 15 && x % 15 == 0) {
            a->v[i] = -1;
            (*modificati)++;
        } else if (a->divisore == 3 && x % 3 == 0 && x % 15 != 0) {
            a->v[i] = 1;
            (*modificati)++;
        }
    }
    return modificati;
}
