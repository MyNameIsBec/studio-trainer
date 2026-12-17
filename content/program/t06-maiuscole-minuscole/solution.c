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
    for (size_t i = 0; a->s[i] != '\0'; i++) {
        char c = a->s[i];
        if (a->modo == 0 && c >= 'a' && c <= 'l') a->s[i] = (char)toupper((unsigned char)c);
        else if (a->modo == 1 && c >= 'M' && c <= 'Z') a->s[i] = (char)tolower((unsigned char)c);
    }
    return NULL;
}

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "uso: %s STRINGA\n", argv[0]);
        return 1;
    }
    char *s = strdup(argv[1]);
    struct Arg a[2] = { { s, 0 }, { s, 1 } };
    pthread_t t[2];
    for (int i = 0; i < 2; i++) pthread_create(&t[i], NULL, trasforma, &a[i]);
    for (int i = 0; i < 2; i++) pthread_join(t[i], NULL);
    printf("%s\n", s);
    free(s);
    return 0;
}
