#ifndef CONTA_H
#define CONTA_H

typedef struct {
    const char *s;  /* stringa alfanumerica, senza spazi */
    int cosa;       /* 0: conta le lettere; 1: conta le cifre */
} ArgConta;

void *conta(void *arg);

#endif
