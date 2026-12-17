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
    while (1) {
        pthread_mutex_lock(&m);
        while (turno != 0 && idx < N) pthread_cond_wait(&cv, &m);
        if (idx >= N) { pthread_mutex_unlock(&m); break; }
        out[idx++] = '0' + rand() % 10;
        turno = 1;
        pthread_cond_broadcast(&cv);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

void *threadB(void *arg) {
    (void)arg;
    while (1) {
        pthread_mutex_lock(&m);
        while (turno != 1 && idx < N) pthread_cond_wait(&cv, &m);
        if (idx >= N) { pthread_mutex_unlock(&m); break; }
        out[idx++] = 'a' + rand() % 26;
        turno = 0;
        pthread_cond_broadcast(&cv);
        pthread_mutex_unlock(&m);
    }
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
    pthread_t a, b;
    pthread_create(&a, NULL, threadA, NULL);
    pthread_create(&b, NULL, threadB, NULL);
    pthread_join(a, NULL);
    pthread_join(b, NULL);
    out[N] = '\0';
    printf("%s\n", out);
    free(out);
    return 0;
}
