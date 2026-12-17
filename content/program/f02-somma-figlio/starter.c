#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    // TODO: pipe, fork; il padre invia i numeri, il figlio stampa la somma; il padre attende e stampa lo stato
    return 0;
}
