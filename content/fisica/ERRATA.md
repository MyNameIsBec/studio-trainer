# Errata di Fisica II: discrepanze rispetto alle note del vault

Ogni valore è stato ricalcolato con le costanti delle note. Qui stanno solo i punti in cui la nota è sbagliata: l'app usa il valore ricalcolato.

## Esercizi - Elettrostatica - Campo e Potenziale § Esercizio 2 (`tre-cariche-allineate`), punto (a)
- **Nella nota:** «respinta da $q_2$ (destra)», $F_1 = 89{,}9 + 43{,}1 = 133\,\text{N}$ verso destra.
- **Ricalcolato:** $F_1 = 89{,}9 - 43{,}2 = 46{,}7\,\text{N}$ verso **sinistra**.
- **Motivo:** $q_1$ e $q_2$ sono positive e $q_2$ sta a destra di $q_1$: la repulsione spinge $q_1$ a sinistra. Solo $q_3$, negativa, la tira a destra.

## Esercizi - Elettrostatica - Campo e Potenziale § Esercizio 2 (`tre-cariche-allineate`), punto (b)
- **Nella nota:** «attratta da $q_1$ (sinistra)», $F_2 = 89{,}9 - 67{,}4 = 22{,}5\,\text{N}$ verso sinistra. Anche l'«errore comune» che segue dice che le due forze sono opposte.
- **Ricalcolato:** $F_2 = 89{,}9 + 67{,}4 = 157\,\text{N}$ verso **destra**.
- **Motivo:** $q_1$ e $q_2$ hanno lo stesso segno e si respingono: $q_1$ spinge $q_2$ a destra, dove la tira anche $q_3$. Le due forze sono concordi. Il punto (c), $111\,\text{N}$ verso sinistra, è giusto.

## Esercizi - Elettrostatica - Campo e Potenziale § Esercizio 6 (`potenziale-due-cariche`), punto (b)
- **Nella nota:** $U = -3{,}85\times 10^{-7}\,\text{J} = -385\,\mu\text{J}$, e «occorre fornire $385\,\mu\text{J}$».
- **Ricalcolato:** $U = -3{,}85\times 10^{-7}\,\text{J} = -385\,\text{nJ}$ (cioè $-0{,}385\,\mu\text{J}$).
- **Motivo:** il valore in joule è giusto, la conversione no: $10^{-7}\,\text{J}$ sono centinaia di nanojoule.

## Guida agli Archetipi di Esercizio § Archetipo 1, «Esempio (metodo)»
- **Nella nota:** con $q_1$, $q_2$, $q_3$ positive e in fila, le forze su $q_1$ sono «repulsione, destra».
- **Ricalcolato:** con $q_1$ a sinistra delle altre, come nell'esercizio 2, sono tutte e due verso **sinistra**; si sommano, come dice la nota.
- **Motivo:** le altre due cariche stanno a destra di $q_1$ e la respingono.

## Guida agli Archetipi di Esercizio § Archetipo 2, «Varianti tipiche», flusso su superficie ruotata
- **Nella nota:** «perpendicolare $\Phi = 0$».
- **Ricalcolato:** il flusso è nullo quando il campo è **parallelo** alla superficie, cioè perpendicolare alla sua normale. Con il campo perpendicolare alla superficie è massimo, $EA$, come scrive l'esercizio 2 di Gauss.

## 03 - Gauss, Condensatori e Dielettrici § 6, «Forza di risucchio nei dielettrici»
- **Nella nota:** se il condensatore è isolato ($q$ costante) «il dielettrico è respinto verso l'esterno (l'energia diminuisce)». È sbagliato anche l'«errore comune» che segue: «i due casi (batteria collegata o scollegata) danno risultati opposti».
- **Corretto:** il dielettrico è **risucchiato** fra le armature anche a carica costante, come con la batteria collegata: il verso della forza è lo stesso nei due casi. Di opposto c'è solo la variazione dell'energia del condensatore.
- **Motivo:** a carica costante $U = q^2/2C$. Inserendo il dielettrico $C$ cresce e $U$ diminuisce: la forza va nel verso in cui l'energia del sistema isolato diminuisce, cioè verso l'interno.

## Esercizi - Induzione e Equazioni di Maxwell § Esercizio 3 (`fem-ali-aereo`), punto (b)
- **Nella nota:** «gli elettroni (negativi) si accumulano all'estremità ovest, lasciando l'estremità **est** a potenziale più alto»; anche il risultato in fondo dice est.
- **Corretto:** è a potenziale più alto l'estremità **ovest** (la sinistra, per il pilota): $V_{\mathrm{ovest}} - V_{\mathrm{est}} = +1{,}18\,\text{mV}$.
- **Motivo:** con $\vec v$ verso nord e $\vec B$ verso il basso, $\vec v\times\vec B$ punta a ovest, come scrive la nota. Le cariche positive sono spinte a ovest e gli elettroni, negativi, a **est**: l'ovest resta positivo.

## Esercizi - Induzione e Equazioni di Maxwell § Esercizio 3 (`fem-ali-aereo`), punto (c)
- **Nella nota:** con il volo verso est «la forza ora è verticale, quindi la differenza di potenziale si sviluppa tra **alto e basso** dell'aereo».
- **Corretto:** la forza è ancora orizzontale e diretta lungo le ali: $\vec v\times\vec B$ punta a **nord**. La differenza di potenziale resta fra le estremità alari, ancora di $1{,}18\,\text{mV}$, con l'estremità nord (di nuovo la sinistra) a potenziale più alto.
- **Motivo:** $\vec v\times\vec B$ è perpendicolare a $\vec B$, che qui è verticale: la forza non può essere verticale. Virando, le ali girano insieme alla velocità.
