# grep e awk

*Dalle note: 12 § Grep, Tabella delle espressioni regolari, AWK, OFS, RS.*

## grep

| Opzione | Effetto |
|---|---|
| `-E` | regex estesa (`+ ? \| {n,m} ()` senza `\`) |
| `-i` / `-v` | ignora maiuscole / righe che **non** corrispondono |
| `-c` | numero di **righe** che corrispondono (non di occorrenze) |
| `-o` | stampa solo la parte trovata, una per riga |
| `-w` / `-x` | parola intera (non attaccata a lettere, cifre, `_`) / riga intera |
| `-n` / `-q` | numero di riga / nessun output, conta solo l'esito |
| `-F` / `-e P` | testo semplice, niente regex / P è il pattern, anche se inizia con `-` |

Regex: `^` inizio, `$` fine, `.` un carattere, `\.` un punto, `* + ?` ripetizioni, `{2,}`, `[a-z]`, `[^,]`, `(a|b)`, `[[:space:]]`. `\d` **non** funziona: usa `[0-9]`. `\w` comprende `_`.

```bash
printf 'uno,due,tre\n' > f.csv
grep -oE '^([^,]+,){2}[^,]+' f.csv | grep -oE '[^,]+$'   # terza colonna
grep -c 'due' f.csv                                      # 1
grep -o -w -F 'due' f.csv | wc -l                        # occorrenze
grep -E '^[1-5]?[0-9]$' f.csv || echo "nessun numero 0-59"
```

## awk

`awk -F: 'BEGIN {…} condizione {azione} END {…}' file`

`$0` riga, `$1…` campi, `$NF` ultimo, `NF` quanti campi, `NR` numero di riga, `FS`/`OFS` separatori di ingresso/uscita, `RS` separatore di record.

Funzioni: `gsub(/regex/, "nuovo", campo)` sostituisce tutto in `campo` (senza il terzo argomento in `$0`); `index(s, t)` è la posizione di `t` in `s`, da 1, o 0 se manca.

```bash
printf 'nome,voto\nAda,28\nBo,17\n' > v.csv
awk -F ',' 'BEGIN { print "Promossi" }
    NR == 1 { next }                    # salta l intestazione
    $2 >= 18 { print $1, $2; n++ }
    END { print "Totale: " n + 0 }' v.csv
awk -F ',' -v col=2 'NR > 1 { s += $col; n++ } END { if (n) printf "%.2f\n", s / n }' v.csv
awk '$1 ~ /^A/ && NF > 0' v.csv         # condizione sola: stampa la riga
awk '{ conta[$1]++ } END { for (k in conta) print k, conta[k] }' v.csv
```

## Errori tipici

- `print a, b` mette OFS; `print a b` li attacca.
- Variabile mai assegnata = stringa vuota: per stampare 0 scrivi `n + 0`.
- Nel programma awk (tra apici singoli) le variabili della shell non si espandono: usa `-v`.
- Dopo `gsub` o un taglio di stringa, per confrontare da numero scrivi `v + 0 > 0`.
- `for (k in a)` non ha un ordine: se serve, `| sort`.
