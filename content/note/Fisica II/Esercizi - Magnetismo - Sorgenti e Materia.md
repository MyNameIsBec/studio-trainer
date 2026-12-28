# Fisica II — Magnetismo: Sorgenti e Materia — Esercizi dal Serway

*Esercizi svolti da Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II, capitolo 29. Valori calcolati con $\mu_0 = 4\pi \times 10^{-7}\,\text{T·m/A}$, $e = 1{,}60 \times 10^{-19}\,\text{C}$.*

---

## Esercizio 1 — Campo di un conduttore rettilineo (Cap. 29)

### Testo

Calcola l'intensità del campo magnetico in un punto distante $25{,}0\,\text{cm}$ da un conduttore lungo e sottile che trasporta una corrente di $2{,}00\,\text{A}$.

### Soluzione

Per un filo rettilineo infinito (o molto lungo) vale la legge di Biot–Savart integrata:

$$B = \frac{\mu_0 I}{2\pi r} = \frac{(4\pi \times 10^{-7})(2{,}00)}{2\pi(0{,}250)} = 1{,}60 \times 10^{-6}\,\text{T} = 1{,}60\,\mu\text{T}$$

**Errore comune:** il campo di un filo rettilineo decade come $1/r$, non come $1/r^2$: raddoppiando la distanza il campo si dimezza.

### Risultato

$$\boxed{B = 1{,}60 \times 10^{-6}\,\text{T}}$$

---

## Esercizio 2 — Campo magnetico dell'elettrone di Bohr (Cap. 29)

### Testo

Nel modello di Bohr del 1913 dell'atomo di idrogeno, un elettrone circonda il protone a una distanza di $5{,}29 \times 10^{-11}\,\text{m}$ con una velocità di $2{,}19 \times 10^6\,\text{m/s}$. Calcola l'intensità del campo magnetico che questo moto produce nella posizione del protone.

### Soluzione

L'elettrone in orbita equivale a una spira circolare percorsa da una corrente:

$$I = \frac{e}{T} = \frac{ev}{2\pi r} = \frac{(1{,}60\times 10^{-19})(2{,}19\times 10^6)}{2\pi(5{,}29\times 10^{-11})} = 1{,}05 \times 10^{-3}\,\text{A}$$

Il campo al centro di una spira di raggio $r$ è $B = \mu_0 I/(2r)$:

$$B = \frac{\mu_0 I}{2r} = \frac{(4\pi\times 10^{-7})(1{,}05\times 10^{-3})}{2(5{,}29\times 10^{-11})} = 12{,}5\,\text{T}$$

**Errore comune:** il campo al centro di una spira è $\mu_0 I/(2r)$, mentre sull'asse a distanza $x$ è $\mu_0 I R^2/[2(x^2+R^2)^{3/2}]$: qui il protone è al centro dell'orbita ($x = 0$).

### Risultato

$$\boxed{B = 12{,}5\,\text{T}}$$

---

## Esercizio 3 — Campo nullo tra due fili paralleli (Cap. 29)

### Testo

Un lungo filo trasporta una corrente di $30{,}0\,\text{A}$ verso sinistra lungo l'asse x. Un secondo lungo filo trasporta una corrente di $50{,}0\,\text{A}$ verso destra lungo la retta ($y = 0{,}280\,\text{m}$, $z = 0$). (a) In quale punto del piano dei due fili il campo magnetico totale è nullo? (b) Una particella con carica $-2{,}00\,\mu\text{C}$ si muove con velocità $150\hat{\imath}\,\text{Mm/s}$ lungo la retta ($y = 0{,}100\,\text{m}$, $z = 0$). Calcola il vettore forza magnetica sulla particella. (c) Quale campo elettrico uniforme permetterebbe alla particella di attraversare la regione senza subire deviazione?

### Soluzione

- **(a) Punto a campo nullo.** I due fili hanno correnti opposte: tra di essi i campi hanno lo stesso verso (non si annullano), quindi il punto a campo nullo si trova al di fuori, dalla parte del filo a corrente minore (l'asse x). Per $y < 0$ i versi sono opposti; imponendo $B_1 = B_2$:

$$\frac{\mu_0(30{,}0)}{2\pi |y|} = \frac{\mu_0(50{,}0)}{2\pi(0{,}280 - y)} \;\Rightarrow\; \frac{30{,}0}{-y} = \frac{50{,}0}{0{,}280 - y}$$

$$8{,}40 - 30{,}0\,y = -50{,}0\,y \;\Rightarrow\; y = -0{,}420\,\text{m}$$

Il campo è nullo a $42{,}0\,\text{cm}$ **sotto** l'asse x (lato del filo a $30{,}0\,\text{A}$).

- **(b) Forza sulla particella.** Nel punto $y = 0{,}100\,\text{m}$ (tra i fili) entrambi i campi sono entranti nel foglio:

$$B = \frac{\mu_0}{2\pi}\Big(\frac{30{,}0}{0{,}100} + \frac{50{,}0}{0{,}180}\Big) = 1{,}16 \times 10^{-4}\,\text{T}\ \text{(nel foglio)}$$

Con $\vec{v} = 150\hat{\imath}\,\text{Mm/s}$ e $\vec{B} = -1{,}16\times 10^{-4}\,\hat{k}\,\text{T}$:

$$\vec{F} = q\,\vec{v}\times\vec{B} = (-2{,}00\times 10^{-6})\,(150\times 10^6\hat{\imath})\times(-1{,}16\times 10^{-4}\hat{k}) = -3{,}47 \times 10^{-2}\,\hat{\jmath}\,\text{N}$$

- **(c) Campo elettrico.** Per la non deviazione $\vec{F} = q(\vec{E} + \vec{v}\times\vec{B}) = 0$, quindi $\vec{E} = -\vec{v}\times\vec{B}$:

$$\vec{E} = -1{,}73 \times 10^{4}\,\hat{\jmath}\,\text{V/m}\ \text{(verso le y negative)}$$

**Errore comune:** con correnti opposte il punto a campo nullo è *esterno* alla regione tra i fili, dalla parte del filo con corrente minore; tra i fili i campi si sommano.

### Risultato

$$\boxed{y = -0{,}420\,\text{m},\qquad \vec{F} = -3{,}47\times 10^{-2}\,\hat{\jmath}\,\text{N},\qquad \vec{E} = -1{,}73\times 10^{4}\,\hat{\jmath}\,\text{V/m}}$$

---

## Esercizio 4 — Corrente nel secondo filo (Cap. 29)

### Testo

Due fili paralleli separati da $4{,}00\,\text{cm}$ si respingono con una forza per unità di lunghezza di $2{,}00 \times 10^{-4}\,\text{N/m}$. La corrente in un filo è $5{,}00\,\text{A}$. (a) Determina la corrente nell'altro filo. (b) Le correnti hanno lo stesso verso o versi opposti? (c) Cosa accadrebbe se il verso di una corrente fosse invertito e raddoppiato?

### Soluzione

- **(a) Corrente.** La forza per unità di lunghezza tra due fili paralleli è:

$$\frac{F}{L} = \frac{\mu_0 I_1 I_2}{2\pi d} \;\Rightarrow\; I_2 = \frac{(F/L)\,2\pi d}{\mu_0 I_1} = \frac{(2{,}00\times 10^{-4})\,2\pi(0{,}0400)}{(4\pi\times 10^{-7})(5{,}00)} = 8{,}00\,\text{A}$$

- **(b)** I fili si respingono, quindi le correnti hanno **versi opposti**.

- **(c)** Se il verso di una corrente fosse invertito (correnti concordi) e la sua intensità raddoppiasse, la forza diventerebbe attrattiva con modulo $F/L = \mu_0(5{,}00)(16{,}0)/(2\pi\cdot 0{,}0400) = 4{,}00\times 10^{-4}\,\text{N/m}$ (il doppio del valore originale, perché $I_2$ raddoppia).

**Errore comune:** correnti parallele si attraggono, correnti antiparallele si respingono: la forza è proporzionale al prodotto $I_1 I_2$, quindi raddoppiare una corrente raddoppia la forza.

### Risultato

$$\boxed{I_2 = 8{,}00\,\text{A}\ \text{(versi opposti)},\qquad F/L = 4{,}00\times 10^{-4}\,\text{N/m}\ \text{(attrattiva dopo l'inversione)}}$$

---

## Esercizio 5 — Bobine del tokamak a forma di toroide (Cap. 29)

### Testo

Le bobine magnetiche di un reattore a fusione tokamak hanno la forma di un toroide con raggio interno di $0{,}700\,\text{m}$ e raggio esterno di $1{,}30\,\text{m}$. Il toroide ha 900 spire di filo di grande diametro, ciascuna percorsa da una corrente di $14{,}0\,\text{kA}$. Determina l'intensità del campo magnetico all'interno del toroide lungo (a) il raggio interno e (b) il raggio esterno.

### Soluzione

Per un toroide ideale il campo è diverso da zero solo all'interno e vale:

$$B = \frac{\mu_0 N I}{2\pi r}$$

- (a) Lungo il raggio interno ($r = 0{,}700\,\text{m}$):

$$B = \frac{(4\pi\times 10^{-7})(900)(14{,}0\times 10^3)}{2\pi(0{,}700)} = 3{,}60\,\text{T}$$

- (b) Lungo il raggio esterno ($r = 1{,}30\,\text{m}$):

$$B = \frac{(4\pi\times 10^{-7})(900)(14{,}0\times 10^3)}{2\pi(1{,}30)} = 1{,}94\,\text{T}$$

**Errore comune:** il campo nel toroide non è uniforme: decade come $1/r$ e dipende dal raggio in cui lo si valuta.

### Risultato

$$\boxed{B_{\text{int}} = 3{,}60\,\text{T},\qquad B_{\text{est}} = 1{,}94\,\text{T}}$$

---

## Esercizio 6 — Corrente in un solenoide (Cap. 29)

### Testo

Un lungo solenoide con 1000 spire uniformemente distribuite su una lunghezza di $0{,}400\,\text{m}$ produce un campo magnetico di intensità $1{,}00 \times 10^{-4}\,\text{T}$ al suo centro. Quale corrente è necessaria negli avvolgimenti?

### Soluzione

Il campo al centro di un solenoide ideale è $B = \mu_0 n I$, con densità di spire $n = N/L$:

$$I = \frac{B}{\mu_0 n} = \frac{1{,}00\times 10^{-4}}{(4\pi\times 10^{-7})(1000/0{,}400)} = \frac{1{,}00\times 10^{-4}}{(4\pi\times 10^{-7})(2{,}50\times 10^3)} = 3{,}18 \times 10^{-2}\,\text{A} = 31{,}8\,\text{mA}$$

**Errore comune:** la densità di spire è $n = N/L$ in spire per metro, non il numero totale di spire.

### Risultato

$$\boxed{I = 31{,}8\,\text{mA}}$$

---

## Esercizio 7 — Flusso attraverso disco e corona circolare (Cap. 29)

### Testo

Un solenoide di raggio $r = 1{,}25\,\text{cm}$ e lunghezza $\ell = 30{,}0\,\text{cm}$ ha 300 spire e trasporta $12{,}0\,\text{A}$. (a) Calcola il flusso attraverso la superficie di un'area a forma di disco di raggio $R = 5{,}00\,\text{cm}$, perpendicolare e centrata sull'asse del solenoide. (b) In una vista ingrandita dell'estremità del solenoide, calcola il flusso attraverso l'area anulare compresa tra un raggio interno $a = 0{,}400\,\text{cm}$ e un raggio esterno $b = 0{,}800\,\text{cm}$.

### Soluzione

Il campo al centro del solenoide è:

$$B = \mu_0 n I = (4\pi\times 10^{-7})\frac{300}{0{,}300}(12{,}0) = 1{,}51 \times 10^{-2}\,\text{T}$$

Fuori dal solenoide il campo è trascurabile, quindi il flusso è dato dal campo per l'area del solenoide che interseca la superficie considerata.

- (a) Il disco di raggio $R = 5{,}00\,\text{cm}$ è attraversato dal campo solo nella parte interna al solenoide (area $\pi r^2$):

$$\Phi = B\,\pi r^2 = (1{,}51\times 10^{-2})\,\pi(0{,}0125)^2 = 7{,}40 \times 10^{-6}\,\text{Wb} = 7{,}40\,\mu\text{Wb}$$

- (b) La corona circolare ($a = 0{,}400\,\text{cm}$, $b = 0{,}800\,\text{cm}$) è interamente interna al solenoide:

$$\Phi = B\,\pi(b^2 - a^2) = (1{,}51\times 10^{-2})\,\pi\bigl((0{,}00800)^2 - (0{,}00400)^2\bigr) = 2{,}27 \times 10^{-6}\,\text{Wb} = 2{,}27\,\mu\text{Wb}$$

**Errore comune:** nel punto (a) l'area da usare è quella del solenoide ($\pi r^2$) attraversata dal campo, non l'intera area del disco $(\pi R^2)$: all'esterno del solenoide $B = 0$.

### Risultato

$$\boxed{\Phi_a = 7{,}40\,\mu\text{Wb},\qquad \Phi_b = 2{,}27\,\mu\text{Wb}}$$

---

## Esercizio 8 — Anello carico rotante (Cap. 29)

### Testo

Un anello non conduttore di raggio $10{,}0\,\text{cm}$ è uniformemente carico con una carica totale positiva di $10{,}0\,\mu\text{C}$. L'anello ruota con velocità angolare costante $20{,}0\,\text{rad/s}$ attorno a un asse passante per il suo centro e perpendicolare al piano dell'anello. Qual è l'intensità del campo magnetico sull'asse dell'anello a $5{,}00\,\text{cm}$ dal centro?

### Soluzione

La carica rotante equivale a una corrente: ogni giro trasporta la carica $q$ in un periodo $T = 2\pi/\omega$:

$$I = \frac{q}{T} = \frac{q\,\omega}{2\pi} = \frac{(10{,}0\times 10^{-6})(20{,}0)}{2\pi} = 3{,}18 \times 10^{-5}\,\text{A}$$

Il campo sull'asse di una spira di raggio $R$ a distanza $x$ è $B = \mu_0 I R^2/[2(x^2+R^2)^{3/2}]$:

$$B = \frac{\mu_0 I R^2}{2(x^2+R^2)^{3/2}} = \frac{(4\pi\times 10^{-7})(3{,}18\times 10^{-5})(0{,}100)^2}{2\bigl((0{,}0500)^2 + (0{,}100)^2\bigr)^{3/2}} = 1{,}43 \times 10^{-10}\,\text{T} = 143\,\text{pT}$$

**Errore comune:** una distribuzione di carica in rotazione è una *corrente*: la carica equivalente per giro è l'intera $q$, non una frazione, e l'asse di rotazione coincide con l'asse della spira equivalente.

### Risultato

$$\boxed{B = 143\,\text{pT}}$$

---

*Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II — Problemi svolti: Cap. 29 (P29.1, P29.3, P29.8, P29.12, P29.19, P29.23, P29.29, P29.35).*
