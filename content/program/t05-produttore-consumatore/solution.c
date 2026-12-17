#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

#define DIM 4

static int buf[DIM];
static int in = 0, out = 0, count = 0;
static int N;
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t nonPieno = PTHREAD_COND_INITIALIZER;
static pthread_cond_t nonVuoto = PTHREAD_COND_INITIALIZER;

void *produttore(void *arg) {
    (void)arg;
    for (int i = 1; i <= N; i++) {
        pthread_mutex_lock(&m);
        while (count == DIM) pthread_cond_wait(&nonPieno, &m);   /* while, non if: la condizione va ricontrollata */
        buf[in] = i;
        in = (in + 1) % DIM;
        count++;
        pthread_cond_signal(&nonVuoto);
        pthread_mutex_unlock(&m);
    }
    return NULL;
}

void *consumatore(void *arg) {
    (void)arg;
    for (int i = 1; i <= N; i++) {
        pthread_mutex_lock(&m);
        while (count == 0) pthread_cond_wait(&nonVuoto, &m);
        int v = buf[out];
        out = (out + 1) % DIM;
        count--;
        pthread_cond_signal(&nonPieno);
        pthread_mutex_unlock(&m);
        printf("Consumato: %d\n", v);
    }
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2 || atoi(argv[1]) < 1) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    N = atoi(argv[1]);
    pthread_t p, c;
    pthread_create(&p, NULL, produttore, NULL);
    pthread_create(&c, NULL, consumatore, NULL);
    pthread_join(p, NULL);
    pthread_join(c, NULL);
    return 0;
}
