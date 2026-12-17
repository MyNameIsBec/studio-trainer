#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    // TODO: crea N figli (il figlio i termina con exit(i)); il padre li attende in ordine di creazione e stampa gli stati
    return 0;
}
