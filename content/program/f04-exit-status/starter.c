#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s N\n", argv[0]);
        return 1;
    }
    // TODO: Crea N figli (il figlio i termina con stato i); il padre ne stampa gli stati in ordine di creazione
    return 0;
}
