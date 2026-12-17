#include <ctype.h>
#include <stdlib.h>
#include "trasforma.h"

void *trasforma(void *arg) {
    ArgTrasforma *a = (ArgTrasforma *)arg;
    int *cambiati = malloc(sizeof *cambiati);      /* risultato sull'heap, liberato dal chiamante */
    if (cambiati == NULL) return NULL;
    *cambiati = 0;
    for (int i = 0; a->s[i] != '\0'; i++) {
        char c = a->s[i];
        if (a->modo == 0 && c >= 'a' && c <= 'l') {
            a->s[i] = (char)toupper((unsigned char)c);
            (*cambiati)++;
        } else if (a->modo == 1 && c >= 'M' && c <= 'Z') {
            a->s[i] = (char)tolower((unsigned char)c);
            (*cambiati)++;
        }
    }
    return cambiati;
}
