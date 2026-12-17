#include <ctype.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

struct Arg {
    const char *s;
    int cosa;        /* 0: lettere, 1: cifre */
    int risultato;
};

void *conta(void *arg) {
    struct Arg *a = arg;
    (void)a;
    // TODO: conta in a->s le lettere (cosa == 0) o le cifre (cosa == 1) e scrivi il totale in a->risultato
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    struct Arg a[2] = { { argv[1], 0, 0 }, { argv[1], 1, 0 } };
    // TODO: crea i due thread, attendili con pthread_join
    printf("Lettere: %d, Numeri: %d\n", a[0].risultato, a[1].risultato);
    return 0;
}
