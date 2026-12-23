# Script bash

*Dalle note: 12 § Metacaratteri, Redirect, Argomenti e variabili speciali, Operatori di test, Strutture di controllo.*

## Scheletro d'esame

```bash
#!/bin/bash
if [ $# -ne 2 ]; then
    echo "Uso: $0 PATTERN DIR" >&2
    exit 1
fi
if [ ! -d "$2" ]; then
    echo "Errore: $2 non è una directory" >&2
    exit 1
fi
: > risultato.txt                  # svuota il file una volta sola
for f in "$2"/*; do
    [ -f "$f" ] || continue        # salta directory e altro
    echo "$(basename "$f"): $(stat -c %s "$f")" >> risultato.txt
done
```

## Variabili, test, conti

| Cosa | Come |
|---|---|
| argomenti | `$1 $2 …`, `$#` quanti, `"$@"` tutti, `$0` nome |
| esito dell'ultimo comando | `$?` (0 = successo) |
| assegnazione | `n=5` (senza spazi); output di un comando: `n=$(wc -l < "$f")` |
| file | `-e` esiste, `-f` regolare, `-d` directory, `-r -w -x` permessi |
| stringhe | `-z` vuota, `-n` non vuota, `=`, `!=` |
| numeri | `-eq -ne -lt -le -gt -ge` |
| regex | `[[ "$x" =~ ^[0-9]+$ ]]` (la regex senza apici) |
| aritmetica intera | `$(( a + b ))`, `$(( a / b ))` **tronca**: per i decimali usa awk |

## case, while, funzioni

```bash
media() { awk -v s="$1" -v n="$2" 'BEGIN { printf "%.2f\n", s / n }'; }
case "$1" in
    ciao) echo "trovato" ;;
    *)    echo "altro" ;;
esac
i=0
while [ "$i" -lt 3 ]; do
    i=$((i + 1))
done
echo $((7 / 2))      # 3
media 7 2            # 3.50
```

## Redirezioni e comandi

`>` sovrascrive, `>>` accoda, `<` legge, `2>` errori, `&>` tutto, `>&2` scrive su stderr, `| tee -a f` video e file.

`stat -c %s f` byte, `stat -c %a f` permessi in ottale, `find DIR -type f -name "*.txt"` (ricorsivo), `wc -l` righe, `sort`, `head -n 1`, `cut -d: -f1`, `ps -e -o pid=,comm=`, `pgrep -x nome`, `kill PID`.

## Errori tipici

- Variabili senza virgolette: scrivi `"$1"`, `"$file"` (con spazi nel nome si spezzano). Eccezione voluta: `kill $pids`, una parola per PID.
- `[ $x = 1 ]` vuole gli spazi dentro le parentesi.
- Il codice d'uscita dello script è quello dell'ultimo comando: un `[ … ] && echo …` falso lo fa uscire con 1. Usa `if`.
- `ls -l` elenca anche le directory, con la loro dimensione.
- `>` dentro un ciclo tiene solo l'ultima riga.
