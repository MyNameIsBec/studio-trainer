#include <stdio.h>
#include <stdlib.h>
#include <fcntl.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc < 3) {
        fprintf(stderr, "uso: %s OUT cmd [args ...]\n", argv[0]);
        return 1;
    }
    // TODO: fork; il figlio apre OUT, ridirige stdout con dup2 ed esegue il comando con execvp; il padre stampa Stato: S
    return 0;
}
