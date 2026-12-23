# Errata: discrepanze rispetto alle note del vault

Correzioni apportate agli esercizi rispetto a come compaiono nelle note. Ogni voce indica cosa dicono le note, cosa fa il contenuto di `content/` e perché.

## s01-conteggio-match — Esercizi - Scripting § Esercizio 1
- **Nelle note:** `echo "$file: $count match(es)" >> results.txt` senza azzerare il file: a ogni esecuzione i risultati si accumulano; nulla viene stampato su stdout.
- **Corretto in content/:** `: > results.txt` prima del ciclo e `tee -a`: le righe vanno su stdout e in `results.txt`, sovrascritto a ogni esecuzione.
- **Motivo:** La traccia chiede di stampare e salvare; un file che cresce a ogni lancio dà risultati sbagliati dalla seconda esecuzione.

## s02-chiave-valore — Esercizi - Scripting § Esercizio 2
- **Nelle note:** `awk -F '=' '... { print $1 ":" $2 }'`: gli spazi attorno a `=` restano, quindi `porta = 8080` stampa `porta : 8080`.
- **Corretto in content/:** Chiave e valore vengono ripuliti con `gsub(/^[ \t]+|[ \t]+$/, "", ...)` prima di stampare `chiave:valore`.
- **Motivo:** Il formato richiesto è `chiave:valore` senza spazi.

## s03-righe-error — Esercizi - Scripting § Esercizio 3
- **Nelle note:** `END { print "Totale righe ERROR:", count }`: se nessuna riga contiene ERROR la variabile `count` non è mai assegnata e il totale esce vuoto (`Totale righe ERROR: `).
- **Corretto in content/:** `END { print "Totale righe ERROR:", count + 0 }`, quindi `Totale righe ERROR: 0`.
- **Motivo:** Una variabile awk non inizializzata è la stringa vuota quando viene stampata.

## s04-file-grandi — Esercizi - Scripting § Esercizio 4
- **Nelle note:** `ls -l "$1" | awk -v t="$2" '$5 > t { print $9 ": " $5 }'`: include anche le directory (la loro dimensione, di solito 4096, supera quasi ogni soglia) e legge il nome da `$9`.
- **Corretto in content/:** Si scorrono i file di `DIR/*` con `[ -f ]` e la dimensione si legge con `stat -c %s`; entrano solo i file regolari.
- **Motivo:** La traccia parla di file; una directory con `size` 4096 non è un file grande.

## s07-account-shell — Esercizi - grep e awk § A1. Nomi di tutti gli account utente
- **Nelle note:** `grep -E "bin/(ba|z)?sh" /etc/passwd`: la regex non è ancorata al campo della shell e seleziona qualunque riga che contenga `bin/sh`, `bin/bash` o `bin/zsh` in un punto qualsiasi (home `/srv/bin/shared`, shell `/usr/bin/shred`).
- **Corretto in content/:** `awk -F ':' '$7 ~ /bin\/(ba|z)?sh$/ { print $1 }'`: si guarda solo il 7° campo e ci si ancora alla fine.
- **Motivo:** Un account con la home in un percorso che contiene `bin/sh` verrebbe elencato pur avendo shell `nologin`.

## s09-numeri — Esercizi - grep e awk § A10–A12. Numeri
- **Nelle note:** La regex per i numeri minori di 10 accetta qualunque negativo (`^-[0-9]+$`), quella per i minori di 255 scarta i negativi: il trattamento dei negativi è incoerente tra le due.
- **Corretto in content/:** Il comportamento delle note è mantenuto (negativi in `lt10`, non considerati in `lt255` e `gt35`) e dichiarato esplicitamente nella traccia.
- **Motivo:** Cambiare le regex avrebbe snaturato l'esercizio; è però un'ambiguità che la traccia deve dichiarare per essere verificabile.

## s10-ip-validi — Esercizi - grep e awk § A13. Indirizzi IP validi
- **Nelle note:** `0?1?[0-9]{1,2}` come alternativa per gli ottetti 0-199: accetta zeri iniziali superflui, ad esempio `0199.1.1.1` (0 + 1 + 99).
- **Corretto in content/:** Gli ottetti 0-199 sono `1[0-9]{2}|[1-9]?[0-9]`: nessuno zero iniziale superfluo, quindi `0199.1.1.1` è rifiutato.
- **Motivo:** `0199` non è un ottetto valido di un indirizzo IPv4.

## s12-filtro-log — Esercizi - grep e awk § B2. Filtraggio dei log
- **Nelle note:** `END { print "Totale righe segnalate:", count }`: senza righe segnalate `count` è vuota e il totale esce vuoto.
- **Corretto in content/:** `count + 0`, quindi `Totale righe segnalate: 0`.
- **Motivo:** Una variabile awk non inizializzata è la stringa vuota quando viene stampata.

## s13-inventario — Esercizi - grep e awk § B3. Riformattazione CSV
- **Nelle note:** Con `OFS = " | "`, `print "Totale:", grand` stampa `Totale: | X`.
- **Corretto in content/:** `print "Totale: " grand` (concatenazione): `Totale: X`.
- **Motivo:** La virgola in `print` inserisce `OFS` anche nella riga finale, dove non è voluto.

## s14-buste-paga — Esercizi - grep e awk § B4. Buste paga
- **Nelle note:** Con `OFS = "\t"` le righe `print "\nTotale buste paga:", total` e `print "Totale Engineering:", eng_total` mettono un TAB tra testo e numero.
- **Corretto in content/:** Si concatena (`print "Totale buste paga: " total + 0`): uno spazio, come nel formato richiesto.
- **Motivo:** Il formato dei totali è `Totale ...: X`, con uno spazio.

## s14-buste-paga — Esercizi - grep e awk § B4. Buste paga
- **Nelle note:** Il file termina con `;` e un a-capo: awk legge un ultimo record composto solo dal newline, che viene stampato come riga `<TAB><TAB>0` prima dei totali.
- **Corretto in content/:** `NF < 8 { next }` scarta i record con meno di 8 campi; i totali usano `+ 0` per stampare 0 se non ci sono record.
- **Motivo:** Non esiste un dipendente "vuoto": la riga spuria sporca l'output.

## s18-riordina-persone — Teoria 12 - Linux Scripting § 12.6 AWK — Riordinare i campi di persone.csv
- **Nelle note:** `awk -F , 'BEGIN {OFS=","} 1 {print $2 " " $1, $3}' persone.csv`: con `-F ,` ogni campo conserva lo spazio che segue la virgola, quindi il comando stampa ` Rossi Mario, mario.rossi@unipa.it`; l'output mostrato nelle note non ha lo spazio iniziale.
- **Corretto in content/:** `awk -F ' *, *' 'BEGIN { OFS = "," } { print $2 " " $1, $3 }'`: il separatore assorbe gli spazi, l'output è `Rossi Mario,mario.rossi@unipa.it`.
- **Motivo:** Il formato richiesto è `Cognome Nome,email` senza spazi iniziali.

## s19-totale-byte — Teoria 12 - Linux Scripting § 12.6 AWK — Totale dei byte dei file (escluse le cartelle)
- **Nelle note:** `awk '/./ {if (NR==5) { print $0 } ; if ($1 !~ /^d/) {sum+=$5}} END {print "Total used memory " sum}'` stampa anche la quinta riga dell'input, a scopo dimostrativo.
- **Corretto in content/:** la stampa della quinta riga è omessa: l'output è solo la riga `Total used memory N` (e `sum + 0`, così un elenco senza nulla da sommare stampa 0).
- **Motivo:** la traccia chiede soltanto il totale; la riga extra non fa parte del risultato.

## s20-media-colonna — Esami Passati § Prova finale A - 11/06/2026, Quesito 2 (soluzione dello studente esame.sh)
- **Nelle note:** Il messaggio per la colonna inesistente usa `$MAX_COLONNE`, variabile mai definita (quella calcolata è `$MAX_COLS`): stampa "Il file ha al massimo  colonne".
- **Corretto in content/:** `$MAX_COLS`.
- **Motivo:** Variabile sbagliata: il messaggio mostrava un numero vuoto.

## s20-media-colonna — Esami Passati § Prova finale A - 11/06/2026, Quesito 2 (nome del file di output)
- **Nelle note:** La soluzione scrive `report.csv`, nome presente nella trascrizione in testo della traccia; il foglio stampato richiede `report.txt` (la nota stessa segnala la discrepanza).
- **Corretto in content/:** `report.txt`, anche nei messaggi.
- **Motivo:** Il foglio stampato è la fonte più attendibile del testo dell'esame.

## s24-termina-programma — Esami Passati § Compito completo - 10/07/2023, Quesito 2 - Script (termina un programma)
- **Nelle note:** L'impostazione suggerisce `pgrep -xi "$1"` (nome confrontato senza distinguere maiuscole, così `./termina Firefox` trova `firefox`) e uscita con codice 1 se il programma non è in esecuzione.
- **Corretto in content/:** Nome confrontato esattamente (`pgrep -x`, case sensitive) e codice d'uscita 0 in entrambi i casi (`NOME terminato` / `NOME non in esecuzione`).
- **Motivo:** Scelta interpretativa dichiarata in `trace.md`: rende il risultato verificabile in modo deterministico e distingue `firefox` da `firefox-bin`.

## f01-ls-wc — Programmazione dei Processi in C § 8. Pipe e ridirezione
- **Nelle note:** l'esempio di `ls | wc -l` fa un solo `fork` (per `ls`) ed esegue `wc` con `exec` nel processo padre: nessuno attende il figlio `ls`, che resta zombie o orfano, e `execlp("ls", "ls", NULL)` elenca la directory corrente invece di una directory data.
- **Corretto in content/:** due figli (F1 esegue `ls DIR`, F2 esegue `wc -l`); il padre chiude entrambe le estremità della pipe e attende entrambi con `waitpid`.
- **Motivo:** il padre deve sempre fare `wait`/`waitpid` sui figli (§ 6 delle stesse note): con `exec` nel padre non esiste più nessuno che possa farlo, e la correzione segnala i figli non attesi.

## f06-itinere-f2-f1-exec — Esami Passati § Prova in itinere 29/04/2026, Soluzione dello studente (processo.c)
- **Nelle note:** `Soluzioni/processo.c` instrada il nome F2 → P → F1 con due pipe (la traccia dell'itinere chiede F2 → F1 diretto, con una pipe creata prima dei due `fork`); usa `#include <wait.h>` (non è lo header POSIX: `<sys/wait.h>`); il `printf` di F1 prima di `execl` va perso quando stdout non è un terminale (serve `fflush` o niente `printf`); dopo `execl` fallita manca `exit` e F1 termina con stato 0; `read` e `fgets` non sono controllati (`n < 0` scrive in `filepath[-1]`, `fgets` può restituire `NULL` e F2 invia spazzatura); `pipe` e `fork` non sono controllati.
- **Corretto in content/:** una sola pipe F2 → F1; `<sys/wait.h>`; nessuna stampa di F1 prima di `exec`; `exit(1)` dopo `execl` fallita; `read` con controllo `n > 0` e `fgets` con controllo `NULL`; `pipe` e `fork` controllati; P attende F2, stampa il PID e poi attende anche F1.
- **Motivo:** ognuno di questi punti produce un comportamento errato o non portabile (output perso, scrittura fuori dal buffer, esecuzione di un path vuoto) che la correzione automatica rileverebbe.

## m01-aeroporto — Esercizi - Monitor § 1. Aeroporto (condizione di atterraggio)
- **Nelle note:** la condizione di attesa di `atterraggio` contiene `(attesaDecollo > 0 && postiTerra == 0)`, già coperta da `postiTerra == 0`.
- **Corretto in content/:** `while (pisteLibere == 0 || postiLiberi == 0) wait();`.
- **Motivo:** il termine è ridondante e fa pensare a una regola che non esiste.

## m01-aeroporto — Esercizi - Monitor § 1. Aeroporto (risvegli)
- **Nelle note:** `atterraggio` e `decollo` non chiamano `notifyAll()` dopo essere passati.
- **Corretto in content/:** chi passa sveglia gli altri.
- **Motivo:** un decollo che aveva ceduto il passo a un atterraggio resterebbe fermo, anche con un'altra pista libera, fino al successivo `fineAtterraggio` o `fineDecollo`. La correzione lo verifica dopo `atterraggio`; dopo `decollo` il risveglio è solo più rapido, perché `fineDecollo` arriva comunque.

## m02-barbiere — Esercizi - Monitor § 2. Barbiere
- **Nelle note:** il codice ha solo un contatore di posti: mancano i barbieri (nessuno chiama i clienti, `fineTaglio()` non dice chi è stato servito) e l'ordine di arrivo è lasciato a `wait()`/`notifyAll()`, che non lo garantiscono.
- **Corretto in content/:** due code FIFO (in piedi, divano), i metodi `prossimoCliente`, `fineTaglio(barbiere, id)` e `attendiTaglio(id)`.
- **Motivo:** la traccia chiede clienti serviti in ordine di arrivo da N barbieri.

## m03-chiuse — Esercizi - Monitor § 3. Chiuse
- **Nelle note:** il livello cambia solo in `esci`: se la chiusa è vuota e il livello è diverso da quello di tutte le barche in attesa, nessuna può entrare e nessuna uscirà mai (deadlock).
- **Corretto in content/:** a chiusa vuota la barca che attende da più tempo porta il livello al proprio canale; `esci` imposta il livello del canale di destinazione.
- **Motivo:** senza questa regola il modello delle note si blocca già all'inizio, se il livello iniziale non è quello di un canale.

## m03-chiuse — Esercizi - Monitor § 3. Chiuse (FIFO per canale)
- **Nelle note:** la regola "ordine FIFO per canale" è enunciata ma il codice non ha code: tra le barche dello stesso canale passa la prima che si sveglia.
- **Corretto in content/:** una lista delle barche in attesa, in ordine di arrivo; entra solo la prima del proprio canale.
- **Motivo:** `notifyAll()` non garantisce l'ordine di risveglio.

## m04-biblioteca — Esercizi - Monitor § 4. Biblioteca
- **Nelle note:** `prendiPostazione()` è `void`: il cliente non sa se ha avuto una stanza o un tavolo, ma `liberaPostazione(boolean stanza)` glielo chiede.
- **Corretto in content/:** `boolean prendiPostazione(int id)` restituisce `true` per la stanza e `false` per il tavolo.
- **Motivo:** senza questa informazione il cliente non può liberare la postazione giusta.

## m05-pizzeria — Esercizi - Monitor § 5. Pizzeria
- **Nelle note:** il codice è incompleto e non compila: `postazioneLibera()` e `esiste()` sono usati sia come booleani sia come indici, e `sforna` non fa nulla.
- **Corretto in content/:** `cerca` restituisce l'indice della casella o -1; `sforna` libera il forno e segna la pizza come pronta; ci sono anche `ordina` e `ritira`.
- **Motivo:** servono tutte le fasi perché il cliente riceva la propria pizza.

## m06-cinema — Esercizi - Monitor § 6. Cinema
- **Nelle note:** `compra` decrementa il contatore e vende subito: non attende il turno, quindi l'ordine della coda non conta nulla.
- **Corretto in content/:** una coda di id per zona; `compra` attende che il cliente sia il primo della sua coda.
- **Motivo:** la traccia dice "al suo turno" e le note stesse indicano code FIFO per zona contro la starvation.

## m07-checkin — Simulazione Prova Finale § Quesito 1 - Check-in aeroporto
- **Nelle note:** `richiediAssistito` non chiama `notifyAll()` dopo aver occupato la postazione e decrementato il contatore di chi attende.
- **Corretto in content/:** chi passa sveglia gli altri.
- **Motivo:** se si liberano due postazioni quasi insieme, un ordinario che cede il passo a un gruppo torna in attesa e non viene più svegliato quando il gruppo è passato: la seconda postazione resta vuota fino al rilascio successivo.

## cap03 — Programmazione dei Processi in C § 3. `fork()` (buffer e a capo)
- **Nelle note:** con `\n` il buffer viene svuotato, quindi nell'esempio `A` compare una volta sola.
- **Corretto in content/:** le domande di teoria precisano che vale quando `stdout` è un terminale.
- **Motivo:** se `stdout` è un file o una pipe il buffer è a blocchi e `\n` non lo svuota: eseguendo l'esempio con `| cat`, `A` compare due volte.

## cap03 — Programmazione dei Processi in C § 5. `wait()` e `waitpid()`
- **Nelle note:** `wait` sospende il padre finché un figlio termina "o si ferma/riprende".
- **Corretto in content/:** le domande di teoria parlano di `wait` solo per i figli terminati.
- **Motivo:** fermate e riprese di un figlio si ottengono con `waitpid` e le opzioni `WUNTRACED` e `WCONTINUED`; `wait` attende la terminazione.

## cap10 — Deadlock e Posticipazione Indefinita § 10.3 (quattro condizioni)
- **Nelle note:** per l'esistenza di un deadlock sono necessarie tutte e quattro le condizioni (ripetuto nella risposta modello di Esami Passati).
- **Corretto in content/:** le domande sui monitor applicano le quattro condizioni solo agli stalli da risorse; una notifica persa o l'attesa di un paziente che non arriva sono deadlock secondo la definizione di inizio capitolo, senza hold-and-wait.
- **Motivo:** la definizione ("attesa di un evento che non accadrà mai") è più ampia del deadlock di risorse a cui si riferiscono le quattro condizioni. All'esame conviene citarle parlando di risorse.

## cap10 — Esami Passati § Compito completo 10/07/2023, Quesito 1 (precedenza alle riconsegne)
- **Nelle note:** la precedenza alle riconsegne può far morire di fame i noleggi, per un flusso continuo di riconsegne.
- **Corretto in content/:** la domanda sul monitor con riconsegna allo sportello dice il contrario: la precedenza, da sola, non blocca i noleggi per sempre.
- **Motivo:** ogni riconsegna presuppone un noleggio già concesso e i veicoli sono in numero finito: se non passano noleggi, le riconsegne si esauriscono. Una quota serve solo ad accorciare le attese.

## cap10 — Esami Passati § Risposta modello fissa sui monitor (definizione di deadlock)
- **Nelle note:** il thread attende un evento che "può essere causato solo da un altro thread dell'insieme, a sua volta bloccato".
- **Corretto in content/:** le domande usano la definizione della Teoria 10, "attesa di un evento particolare che non accadrà mai".
- **Motivo:** la clausola non si adatta a notifiche mancanti, attese di un arrivo che non ci sarà o di un thread che aspetta sé stesso: sono blocchi definitivi senza un altro thread bloccato che possa causare l'evento.

## cap10 — Esami Passati § Compito completo 26/06/2025, Quesito 1 (sportelli tenuti in attesa)
- **Nelle note:** se tutti gli sportelli sono occupati da clienti in attesa, "nessuno può più operare".
- **Corretto in content/:** la domanda sul monitor dice che, nel caso con soli standard in attesa di un A, il blocco è temporaneo.
- **Motivo:** in quella traccia la riconsegna non richiede uno sportello: i veicoli rientrano, chi è allo sportello li prende e lo libera. Sarebbe definitivo se anche riconsegnare richiedesse uno sportello, o se il veicolo spettasse a chi è ancora fuori in attesa di uno sportello.
