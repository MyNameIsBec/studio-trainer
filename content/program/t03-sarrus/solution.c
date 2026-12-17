#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

static int M[3][3];
static int sommaPrincipale = 0, sommaSecondaria = 0;

void *principale(void *arg) {
    (void)arg;
    sommaPrincipale = M[0][0] * M[1][1] * M[2][2]
                    + M[0][1] * M[1][2] * M[2][0]
                    + M[0][2] * M[1][0] * M[2][1];
    return NULL;
}

void *secondaria(void *arg) {
    (void)arg;
    sommaSecondaria = M[0][2] * M[1][1] * M[2][0]
                    + M[0][1] * M[1][0] * M[2][2]
                    + M[0][0] * M[1][2] * M[2][1];
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 10) {
        fprintf(stderr, "uso: %s a b c d e f g h i\n", argv[0]);
        return 1;
    }
    for (int i = 0; i < 9; i++) M[i / 3][i % 3] = atoi(argv[i + 1]);
    pthread_t t1, t2;
    pthread_create(&t1, NULL, principale, NULL);
    pthread_create(&t2, NULL, secondaria, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Determinante: %d\n", sommaPrincipale - sommaSecondaria);
    return 0;
}
