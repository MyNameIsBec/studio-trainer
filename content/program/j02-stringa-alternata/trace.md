# Stringa alternata cifre/lettere (Java)

Scrivi la classe Java `StringaAlternata`: due thread generano una stringa di N caratteri; il thread A scrive **cifre** `[0-9]`, il thread B **lettere minuscole** `[a-z]`, alternati e a partire dalla cifra (es. `15ad36gt78`).

**Invocazione:** `java StringaAlternata N` con N ≥ 1.

**Output atteso (stampa finale)**

Una sola riga di esattamente N caratteri: posizioni pari cifre, posizioni dispari lettere minuscole.

**Chiamate richieste:** `wait`, `notifyAll`.

## Vincoli

- Sincronizza con `synchronized` e `wait()`/`notifyAll()` su uno stesso oggetto (anche `StringaAlternata.class`); `wait()` sempre in un `while`.
- Entrambi i thread devono terminare dopo N caratteri (anche per N dispari); il main li attende con `join()`.
