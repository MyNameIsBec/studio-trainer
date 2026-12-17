#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    // TODO: pipe, due fork. F2 legge il path da tastiera e lo scrive nella pipe; F1 lo legge ed esegue il programma con una exec.
    // P attende F2, stampa "PID di F2: N", poi attende F1.
    return 0;
}
