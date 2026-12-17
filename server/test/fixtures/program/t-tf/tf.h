#ifndef TF_H
#define TF_H

struct Arg {
    const char *testo;
    int inizio;
    int fine;
    char c;
    int conteggio;
};

void *conta(void *arg);

#endif
