#ifndef TRASFORMA_H
#define TRASFORMA_H

typedef struct {
    char *s;   /* stringa modificabile, condivisa dai due thread */
    int modo;  /* 0: lettere a-l -> maiuscole; 1: lettere M-Z -> minuscole */
} ArgTrasforma;

void *trasforma(void *arg);

#endif
