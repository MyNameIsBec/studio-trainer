# Rimuovi la cartella con exec

Il programma crea un figlio che esegue `rm -r dati` con `execlp`; il padre lo attende e stampa `fatto`.
