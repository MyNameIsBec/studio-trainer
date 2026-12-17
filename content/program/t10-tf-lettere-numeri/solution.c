#include <ctype.h>
#include <stdlib.h>
#include "conta.h"

void *conta(void *arg) {
    ArgConta *a = (ArgConta *)arg;
    int *n = malloc(sizeof *n);                    /* risultato sull'heap, liberato dal chiamante */
    if (n == NULL) return NULL;
    *n = 0;
    for (const char *p = a->s; *p != '\0'; p++) {
        if (a->cosa == 0 ? isalpha((unsigned char)*p) : isdigit((unsigned char)*p)) (*n)++;
    }
    return n;
}
