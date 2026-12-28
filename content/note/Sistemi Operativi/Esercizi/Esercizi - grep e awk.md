# Esercizi - grep e awk

[[Sistemi Operativi/Indice|Indice]] | [[Sistemi Operativi/Esercizi/Esercizi - Scripting|Esercizi - Scripting →]]

**Riferimento:** Lezioni 14 + esercizi grep/awk
**Argomenti:** esercizi svolti su espressioni regolari, `grep` e `awk`.

---

## Parte A — grep

### A1. Nomi di tutti gli account utente

```bash
grep -E "bin/(ba|z)?sh" /etc/passwd | grep -o -E "^[^:]*"
```

- Si selezionano le righe con una shell valida, poi si estrae il nome utente (prima del `:`).

### A2. File e cartelle tranne `.` e `..`

```bash
ls -a | grep -v -E "^\.{1,2}$"
```

### A3. File eseguibili dal proprietario e modificabili dagli altri

```bash
ls -l | grep -E '^-..x.{4}w' | grep -oE '[^ ]*$'
```

- `^-..x` → file regolare con `x` del proprietario.
- `.{4}w` → il nono carattere (permesso di scrittura per gli altri) è `w`.

### A4. Togliere il permesso di scrittura agli altri

```bash
chmod o-w $(ls -l | grep -E '^-..x.{4}w' | grep -oE '[^ ]*$')
```

### A5. Contare le parole di `target.txt` presenti in `text.txt`

```bash
cat text.txt | grep -o -E '\w+' | grep -c -f target.txt
```

### A6–A9. File CSV

Dato `file.csv`:

```
blu,100,rosso
rosso,25,blu
Blu,810,,
verde,99,gatto
giallo,15,100
blu,937,verde
giallo,001,
```

- **Righe con numero > 99**:

```bash
grep -E '0*[1-9][0-9]{2,}' file.csv
```

- **Righe che iniziano con Blu/blu**:

```bash
grep -E '^[bB]lu' file.csv
```

- **Terza colonna con secondo campo < 100**:

```bash
grep -E ',0*[1-9]?[0-9],' file.csv | grep -oE '[^,]+$'
```

- **Righe con terza colonna vuota**:

```bash
grep -vE '^([^,]+,){2}[^,]' file.csv
# oppure
grep -E '(,,$|,$)' file.csv
```

### A10–A12. Numeri

- **Solo numeri < 10**:

```bash
grep -E "(^[0]*[0-9]$)|(^-[0-9]+$)"
```

- **Solo numeri > 35**:

```bash
grep -E "(^[0]*[1-9][0-9]{2,}$)|(^[0]*[4-9][0-9]$)|(^[0]*[3][6-9]$)"
```

- **Solo numeri < 255**:

```bash
grep -E "(^[0]*[1]?[0-9]{1,2}$)|(^[0]*[2][0-4][0-9]$)|(^[0]*[2][5][0-4]$)"
```

### A13. Indirizzi IP validi

```bash
grep -E '^(25[0-5]|2[0-4][0-9]|0?1?[0-9]{1,2})(\.(25[0-5]|2[0-4][0-9]|0?1?[0-9]{1,2})){3}$'
```

### A14. Tre parole consecutive con iniziale maiuscola

```bash
grep -E '.*([A-Z][a-z]+ ){3}.*' file.txt
```

### A15. Indirizzi email

```bash
grep -E '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,7}' file.txt
```

---

## Parte B — awk

### B1. Media dei voti

File `voti.txt`:

```
Alice 28 25 30
Bob   25 18 22
Carol 22 28 25
Diana 23 25 20
```

```bash
awk 'BEGIN { print "Nome", "Media"; count = 0 }
     {
         avg = ($2 + $3 + $4) / 3
         print $1, avg
         count++
     }
     END { print "Studenti analizzati:", count }' voti.txt
```

### B2. Filtraggio dei log

File `access.log`: `IP METODO PATH STATO`.

```bash
awk '
$4 == "401" && $2 == "POST" { print $0; count++ }
$4 == "403" { print "BLOCKED:", $1, "tried", $3; count++ }
END { print "Totale righe segnalate:", count }
' access.log
```

### B3. Riformattazione CSV

File `inventory.csv`: `item,category,quantity,unit_price`.

```bash
awk 'BEGIN { FS = ","; OFS = " | " }
NR != 1 {
    total = $3 * $4
    print $1, $2, total
    grand += total
}
END { print "Totale:", grand }' inventory.csv
```

### B4. Buste paga

File `payroll.dat` con record separati da `;` e campi da `:`.

```bash
awk 'BEGIN { RS = ";"; FS = ":"; OFS = "\t" }
{
    name  = $2
    dept  = $4
    hours = $6
    rate  = $8
    if (hours <= 40)
        gross = hours * rate
    else
        gross = 40 * rate + (hours - 40) * rate * 1.5
    print name, dept, gross
    total += gross
    if (dept == "Engineering") eng_total += gross
}
END {
    print "\nTotale buste paga:", total
    print "Totale Engineering:", eng_total
}' payroll.dat
```

### B5. Stampa dinamica di colonne

```bash
awk '
/^#/ {
    col = $3
    print ""
    next
}
{
    print $1, col, $col
}' sensors.dat
```

- `$3` dell'intestazione indica quale colonna leggere; `$col` accede dinamicamente a quella colonna.

### B6. Tabella pivot

```bash
sort sensors2.txt | awk '
{
    if ($1 != corrente) {
        if (corrente != "") print corrente, valori
        corrente = $1
        valori = $3
    } else {
        valori = valori "," $3
    }
}
END { print corrente, valori }'
```

---

## Riepilogo

- `grep -E` per regex estese; `-o` per estrarre solo il match; `-v` per invertire; `-c` per contare.
- `awk` per righe e campi; `BEGIN`/`END` per intestazioni e totali; `-F`/`FS`/`RS`/`OFS` per i separatori; `-v` per passare variabili.
- Nei controlli numerici con grep conviene ragionare sulle cifre, non sul valore.
