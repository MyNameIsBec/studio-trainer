#include <pthread.h>
#include <stdio.h>
#include <string.h>
#include "tf.h"

int main(int argc, char *argv[]) {
    if (argc != 3) { fprintf(stderr, "uso: %s testo carattere\n", argv[0]); return 1; }
    int n = (int)strlen(argv[1]);
    struct Arg a[2] = {
        { argv[1], 0, n / 2, argv[2][0], 0 },
        { argv[1], n / 2, n, argv[2][0], 0 },
    };
    pthread_t t[2];
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, conta, &a[i]);
    for (int i = 0; i < 2; i++) pthread_join(t[i], NULL);
    printf("Occorrenze: %d\n", a[0].conteggio + a[1].conteggio);
    return 0;
}
