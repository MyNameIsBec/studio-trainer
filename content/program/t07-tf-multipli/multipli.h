#ifndef MULTIPLI_H
#define MULTIPLI_H

typedef struct {
    int *v;        /* array condiviso dai due thread */
    int n;         /* numero di elementi di v */
    int divisore;  /* 15 oppure 3: la categoria di cui il thread si occupa */
} ArgMultipli;

void *modifica(void *arg);

#endif
