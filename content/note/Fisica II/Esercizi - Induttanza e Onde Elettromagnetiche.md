# Fisica II — Induttanza e Onde Elettromagnetiche — Esercizi dal Serway

*Esercizi svolti da Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II, capitoli 31 e 33. Valori calcolati con $c = 3{,}00\times 10^{8}\,\text{m/s}$ e $\mu_0 = 4\pi \times 10^{-7}\,\text{T·m/A}$.*

---

## Esercizio 1 — Fem autoindotta in un induttore (Cap. 31)

### Testo

Un induttore di $10{,}0\,\text{mH}$ trasporta una corrente $i = I_{\max}\sin(\omega t)$, con $I_{\max} = 2{,}00\,\text{A}$ e $f = \omega/2\pi = 60{,}0\,\text{Hz}$. Qual è la fem autoindotta in funzione del tempo?

### Soluzione

La fem autoindotta è $\varepsilon = -L\,di/dt$:

$$\varepsilon = -L\frac{d}{dt}\left(I_{\max}\sin\omega t\right) = -L\,I_{\max}\,\omega\cos(\omega t)$$

con $\omega = 2\pi f = 377\,\text{rad/s}$:

$$\varepsilon = -(0{,}0100)(2{,}00)(377)\cos(377t) = -(7{,}54\,\text{V})\cos(377t)$$

**Errore comune:** la fem autoindotta è proporzionale alla *derivata* della corrente: è massima quando la corrente attraversa lo zero (pendenza massima) e nulla quando la corrente è massima.

### Risultato

$$\boxed{\varepsilon = -(7{,}54\,\text{V})\cos(377t)}$$

---

## Esercizio 2 — Solenoide: campo, flusso e induttanza (Cap. 31)

### Testo

Una corrente di $40{,}0\,\text{mA}$ è trasportata da un solenoide con nucleo d'aria avvolto uniformemente, con 450 spire, diametro di $15{,}0\,\text{mm}$ e lunghezza di $12{,}0\,\text{cm}$. Calcola (a) il campo magnetico dentro il solenoide, (b) il flusso magnetico attraverso ogni spira e (c) l'induttanza del solenoide. (d) Se la corrente fosse diversa, quali di queste quantità cambierebbero?

### Soluzione

L'area di una spira è $A = \pi r^2 = \pi(7{,}50\times 10^{-3})^2 = 1{,}77\times 10^{-4}\,\text{m}^2$ e la densità di spire è $n = N/\ell = 450/0{,}120 = 3{,}75\times 10^{3}$ spire/m.

- **(a) Campo** nel solenoide:

$$B = \mu_0 n I = (4\pi\times 10^{-7})(3{,}75\times 10^{3})(0{,}0400) = 1{,}88\times 10^{-4}\,\text{T}$$

- **(b) Flusso** attraverso ciascuna spira:

$$\Phi_1 = BA = (1{,}88\times 10^{-4})(1{,}77\times 10^{-4}) = 3{,}33\times 10^{-8}\,\text{Wb}$$

- **(c) Induttanza**:

$$L = \frac{N\Phi_1}{I} = \frac{(450)(3{,}33\times 10^{-8})}{0{,}0400} = 3{,}75\times 10^{-4}\,\text{H} = 0{,}375\,\text{mH}$$

- **(d)** Campo, flusso e fem scalano con $I$: $B$ e $\Phi_1$ cambiano con la corrente, mentre l'induttanza $L$ (grandezza geometrica) resta la stessa.

**Errore comune:** $n$ è il numero di spire *per metro* ($N/\ell$), non il numero totale di spire; e per l'induttanza si usa il flusso per singola spira moltiplicato per $N$.

### Risultato

$$\boxed{B = 1{,}88\times 10^{-4}\,\text{T},\qquad \Phi_1 = 3{,}33\times 10^{-8}\,\text{Wb},\qquad L = 0{,}375\,\text{mH}}$$

---

## Esercizio 3 — Energia immagazzinata in un induttore (Cap. 31)

### Testo

Una batteria da $24{,}0\,\text{V}$ è collegata in serie a un resistore e a un induttore, con $R = 8{,}00\,\Omega$ e $L = 4{,}00\,\text{H}$, rispettivamente. Trova l'energia immagazzinata nell'induttore (a) quando la corrente raggiunge il suo valore massimo e (b) in un istante a un intervallo di tempo di una costante di tempo dopo la chiusura dell'interruttore.

### Soluzione

La corrente di regime è $I_{\max} = \varepsilon/R = 24{,}0/8{,}00 = 3{,}00\,\text{A}$, raggiunta dopo un tempo lungo rispetto a $\tau = L/R$.

- **(a) Energia a regime:**

$$U = \tfrac{1}{2}L I_{\max}^2 = \tfrac{1}{2}(4{,}00)(3{,}00)^2 = 18{,}0\,\text{J}$$

- **(b) Dopo un tempo $\tau$** la corrente è $i = I_{\max}(1 - e^{-1}) = 3{,}00(0{,}632) = 1{,}90\,\text{A}$:

$$U(\tau) = \tfrac{1}{2}L i^2 = \tfrac{1}{2}(4{,}00)(1{,}90)^2 = 7{,}19\,\text{J}$$

**Errore comune:** la corrente cresce con legge $i = I_{\max}(1-e^{-t/\tau})$: a $t = \tau$ vale $63{,}2\%$ della corrente massima, non il $100\%$, quindi l'energia non è ancora a regime.

### Risultato

$$\boxed{U_{\max} = 18{,}0\,\text{J},\qquad U(\tau) = 7{,}19\,\text{J}}$$

---

## Esercizio 4 — Induttanza mutua (Cap. 31)

### Testo

Una fem di $96{,}0\,\text{mV}$ è indotta negli avvolgimenti di una bobina quando la corrente in una bobina vicina sta aumentando al ritmo di $1{,}20\,\text{A/s}$. Qual è l'induttanza mutua delle due bobine?

### Soluzione

Dalla definizione di induttanza mutua, $\varepsilon_2 = -M\,di_1/dt$:

$$M = \frac{|\varepsilon_2|}{|di_1/dt|} = \frac{96{,}0\times 10^{-3}}{1{,}20} = 0{,}0800\,\text{H} = 80{,}0\,\text{mH}$$

**Errore comune:** la fem indotta è legata alla *velocità di variazione* della corrente, non al suo valore: è l'ampiezza di $di/dt$ che determina $M$.

### Risultato

$$\boxed{M = 80{,}0\,\text{mH}}$$

---

## Esercizio 5 — Circuito LC (Cap. 31)

### Testo

Un circuito LC è costituito da un induttore da $20{,}0\,\text{mH}$ e un condensatore da $0{,}500\,\mu\text{F}$. Se la corrente istantanea massima nel circuito è $0{,}100\,\text{A}$, qual è la massima differenza di potenziale ai capi del condensatore?

### Soluzione

Nelle oscillazioni LC l'energia si conserva: quando la corrente è massima tutta l'energia è nel campo magnetico ($\tfrac{1}{2}LI^2_{\max}$), quando è nulla tutta l'energia è nel condensatore ($\tfrac{1}{2}C\Delta V^2_{\max}$):

$$\tfrac{1}{2}L I_{\max}^2 = \tfrac{1}{2}C \Delta V_{\max}^2 \;\Rightarrow\; \Delta V_{\max} = I_{\max}\sqrt{\frac{L}{C}}$$

$$\Delta V_{\max} = (0{,}100)\sqrt{\frac{0{,}0200}{5{,}00\times 10^{-7}}} = (0{,}100)(200) = 20{,}0\,\text{V}$$

**Errore comune:** l'energia si scambia tra condensatore e induttore; il potenziale massimo sul condensatore si ha quando la corrente è *zero*, non quando è massima.

### Risultato

$$\boxed{\Delta V_{\max} = 20{,}0\,\text{V}}$$

---

## Esercizio 6 — Corrente di spostamento in un condensatore (Cap. 33, Esempio 33.1)

### Testo

Una tensione variabile sinusoidalmente è applicata ai capi di un condensatore. La capacità è $C = 8{,}00\,\mu\text{F}$, la frequenza della tensione applicata è $f = 3{,}00\,\text{kHz}$ e l'ampiezza della tensione è $\Delta V_{\max} = 30{,}0\,\text{V}$. Trova la corrente di spostamento nel condensatore.

### Soluzione

La carica sul condensatore è $q = C\Delta V$ con $\Delta V = \Delta V_{\max}\sin\omega t$. La corrente di spostamento vale $I_d = dq/dt$:

$$I_d = \frac{dq}{dt} = C\frac{d}{dt}\left(\Delta V_{\max}\sin\omega t\right) = \omega C\,\Delta V_{\max}\cos(\omega t)$$

con $\omega = 2\pi f = 2\pi(3{,}00\times 10^{3}) = 1{,}88\times 10^{4}\,\text{rad/s}$:

$$I_d = 2\pi(3{,}00\times 10^{3})(8{,}00\times 10^{-6})(30{,}0)\cos[(1{,}88\times 10^{4})t] = (4{,}52\,\text{A})\cos[(1{,}88\times 10^{4})t]$$

La corrente di spostamento tra le armature è uguale in modulo alla corrente di conduzione nel filo: è questo il termine aggiunto da Maxwell alla legge di Ampère.

**Errore comune:** la corrente di spostamento non è una "corrente reale" di cariche, ma un termine che tiene conto della variazione del campo elettrico tra le armature: numericamente però è identica alla corrente di conduzione del circuito.

### Risultato

$$\boxed{I_d = (4{,}52\,\text{A})\cos[(1{,}88\times 10^{4})\,t]}$$

---

## Esercizio 7 — Laser industriale: campo magnetico, intensità e potenza (Cap. 33)

### Testo

I laser ad alta potenza nelle fabbriche sono usati per tagliare tessuti e metalli. Uno di questi laser ha un diametro del fascio di $1{,}00\,\text{mm}$ e genera un campo elettrico con ampiezza di $0{,}700\,\text{MV/m}$ sul bersaglio. Trova (a) l'ampiezza del campo magnetico prodotto, (b) l'intensità del laser e (c) la potenza erogata dal laser.

### Soluzione

- **(a) Campo magnetico.** In un'onda elettromagnetica $E = cB$:

$$B_{\max} = \frac{E_{\max}}{c} = \frac{0{,}700\times 10^{6}}{3{,}00\times 10^{8}} = 2{,}33\times 10^{-3}\,\text{T} = 2{,}33\,\text{mT}$$

- **(b) Intensità** (valore medio del vettore di Poynting):

$$I = \frac{E_{\max}^2}{2\mu_0 c} = \frac{(0{,}700\times 10^{6})^2}{2(4\pi\times 10^{-7})(3{,}00\times 10^{8})} = 6{,}50\times 10^{8}\,\text{W/m}^2 = 650\,\text{MW/m}^2$$

- **(c) Potenza** erogata, sul fascio di sezione $A = \pi r^2$ con $r = 0{,}500\,\text{mm}$:

$$P = I A = (6{,}50\times 10^{8})\,\pi(5{,}00\times 10^{-4})^2 = 511\,\text{W}$$

**Errore comune:** l'intensità media usa la *metà* del prodotto $E_{\max}B_{\max}/\mu_0$ perché è la media temporale di $\sin^2$ (o $\cos^2$) a valere $1/2$.

### Risultato

$$\boxed{B_{\max} = 2{,}33\,\text{mT},\qquad I = 650\,\text{MW/m}^2,\qquad P = 511\,\text{W}}$$

---

## Esercizio 8 — Pressione di radiazione su uno specchio (Cap. 33)

### Testo

Un fascio laser di $25{,}0\,\text{mW}$ e diametro $2{,}00\,\text{mm}$ viene riflesso a incidenza normale da uno specchio perfettamente riflettente. Calcola la pressione di radiazione sullo specchio.

### Soluzione

L'intensità del fascio è:

$$I = \frac{P}{A} = \frac{0{,}0250}{\pi(1{,}00\times 10^{-3})^2} = 7{,}96\times 10^{3}\,\text{W/m}^2$$

Per una riflessione normale (lo specchio riceve doppio impulso rispetto all'assorbimento):

$$P_{\text{rad}} = \frac{2I}{c} = \frac{2(7{,}96\times 10^{3})}{3{,}00\times 10^{8}} = 5{,}31\times 10^{-5}\,\text{Pa}$$

**Errore comune:** per una superficie *riflettente* la pressione di radiazione è $2I/c$ (doppio trasferimento di quantità di moto), non $I/c$ che vale per l'assorbimento completo.

### Risultato

$$\boxed{P_{\text{rad}} = 5{,}31\times 10^{-5}\,\text{Pa}}$$

---

*Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II — Problemi svolti: Cap. 31 (P31.1, P31.7, P31.23, P31.25, P31.30), Cap. 33 (Es. 33.1, P33.15, P33.21).*
