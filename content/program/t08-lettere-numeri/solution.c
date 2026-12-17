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
    int n = 0;
    for (const char *p = a->s; *p != '\0'; p++) {
        if (a->cosa == 0 ? isalpha((unsigned char)*p) : isdigit((unsigned char)*p)) n++;
    }
    a->risultato = n;
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    struct Arg a[2] = { { argv[1], 0, 0 }, { argv[1], 1, 0 } };
    pthread_t t[2];
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, conta, &a[i]);
    for (int i = 0; i < 2; i++) pthread_join(t[i], NULL);
    printf("Lettere: %d, Numeri: %d\n", a[0].risultato, a[1].risultato);
    return 0;
}
