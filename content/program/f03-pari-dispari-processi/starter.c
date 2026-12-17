#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    // TODO: una pipe per figlio, due fork (posizioni pari / dispari), il padre legge le somme, attende i figli e stampa
    return 0;
}
