#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "uso: %s n1 [n2 ...]\n", argv[0]);
        return 1;
    }
    // TODO: Il padre invia i numeri al figlio, che stampa la somma; il padre attende il figlio e ne stampa lo stato
    return 0;
}
