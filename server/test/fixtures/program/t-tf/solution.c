#include <stddef.h>
#include "tf.h"

void *conta(void *arg) {
    struct Arg *a = arg;
    a->conteggio = 0;
    for (int i = a->inizio; i < a->fine; i++)
        if (a->testo[i] == a->c) a->conteggio++;
    return NULL;
}
