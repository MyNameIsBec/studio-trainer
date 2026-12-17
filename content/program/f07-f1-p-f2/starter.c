#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    // TODO: due pipe (P -> F2 e F2 -> F1) e due fork. P legge il nome del file, lo invia a F2 e attende F1 e poi F2;
    // F2 lo inoltra a F1; F1 lo legge ed esegue "bash <nome>".
    return 0;
}
