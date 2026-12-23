#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    // TODO: Due figli calcolano le somme (posizioni pari e dispari); il padre le riceve, attende i figli e stampa
    return 0;
}
