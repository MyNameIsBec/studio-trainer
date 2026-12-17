#include <ctype.h>
#include <stdlib.h>
#include "trasforma.h"

void *trasforma(void *arg) {
    ArgTrasforma *a = (ArgTrasforma *)arg;
    (void)a;
    // TODO: modo 0: lettere a-l -> maiuscole; modo 1: lettere M-Z -> minuscole; gli altri caratteri restano invariati.
    // Restituisci un int * allocato con malloc che contiene il numero di caratteri cambiati.
    return NULL;
}
