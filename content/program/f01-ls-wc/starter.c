#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s DIR\n", argv[0]);
        return 1;
    }
    // TODO: Fai ciò che fa `ls DIR | wc -l`, con due figli collegati da una pipe; il padre li attende
    return 0;
}
