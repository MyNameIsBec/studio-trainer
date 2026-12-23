#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
static char *out;
static int N;
static int turno = 0;   /* 0 = thread A (cifre), 1 = thread B (lettere) */
static int idx = 0;

void *threadA(void *arg) {
    (void)arg;
    // TODO: Scrivi le cifre, alternandoti con threadB, finché la stringa ha N caratteri
    return NULL;
}

void *threadB(void *arg) {
    (void)arg;
    // TODO: Come threadA, ma con le lettere minuscole
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2 || atoi(argv[1]) < 1) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    N = atoi(argv[1]);
    out = malloc(N + 1);
    srand(time(NULL));
    // TODO: Esegui i due thread e stampa la stringa
    out[0] = '\0';
    printf("%s\n", out);
    free(out);
    return 0;
}
