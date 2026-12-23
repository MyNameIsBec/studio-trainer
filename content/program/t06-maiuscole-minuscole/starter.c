#include <ctype.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

struct Arg {
    char *s;
    int modo;   /* 0: a-l -> maiuscole, 1: M-Z -> minuscole */
};

void *trasforma(void *arg) {
    struct Arg *a = arg;
    (void)a;
    // TODO: Trasforma in a->s solo i caratteri della categoria a->modo
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    char *s = strdup(argv[1]);
    // TODO: Due thread sulla stessa stringa (modo 0 e modo 1), poi stampa
    printf("%s\n", s);
    free(s);
    return 0;
}
