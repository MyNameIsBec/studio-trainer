#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s DIR\n", argv[0]);
        return 1;
    }
    // TODO: pipe, due fork (F1 esegue ls DIR, F2 esegue wc -l), dup2, exec, waitpid su entrambi
    return 0;
}
