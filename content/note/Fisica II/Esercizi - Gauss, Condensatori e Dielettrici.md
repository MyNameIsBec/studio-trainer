# Fisica II — Gauss, Condensatori e Dielettrici — Esercizi dal Serway

*Esercizi svolti da Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II, capitoli 23 e 25. Valori calcolati con $k = 1/(4\pi\varepsilon_0) = 8{,}99 \times 10^9\,\text{N·m}^2/\text{C}^2$ e $\varepsilon_0 = 8{,}85 \times 10^{-12}\,\text{C}^2/\text{N·m}^2$.*

---

## Esercizio 1 — Campo elettrico sull'asse di un anello (Cap. 23)

### Testo

Un anello uniformemente carico di raggio $10{,}0\,\text{cm}$ possiede una carica totale di $75{,}0\,\mu\text{C}$. Determina il campo elettrico sull'asse dell'anello a (a) $1{,}00\,\text{cm}$, (b) $5{,}00\,\text{cm}$, (c) $30{,}0\,\text{cm}$ e (d) $100\,\text{cm}$ dal centro dell'anello.

### Soluzione

Per un anello di raggio $a$ e carica totale $Q$, il campo sull'asse a distanza $x$ dal centro vale:

$$E(x) = \frac{kQx}{(x^2 + a^2)^{3/2}}$$

Con $Q = 75{,}0\,\mu\text{C}$ e $a = 0{,}100\,\text{m}$:

- (a) $x = 1{,}00\,\text{cm}$: $E = \dfrac{(8{,}99\times 10^9)(75{,}0\times 10^{-6})(0{,}0100)}{(0{,}0100^2 + 0{,}100^2)^{3/2}} = 6{,}64 \times 10^6\,\text{N/C}$
- (b) $x = 5{,}00\,\text{cm}$: $E = \dfrac{(8{,}99\times 10^9)(75{,}0\times 10^{-6})(0{,}0500)}{(0{,}0500^2 + 0{,}100^2)^{3/2}} = 2{,}41 \times 10^7\,\text{N/C}$
- (c) $x = 30{,}0\,\text{cm}$: $E = \dfrac{(8{,}99\times 10^9)(75{,}0\times 10^{-6})(0{,}300)}{(0{,}300^2 + 0{,}100^2)^{3/2}} = 6{,}39 \times 10^6\,\text{N/C}$
- (d) $x = 100\,\text{cm}$: $E = \dfrac{(8{,}99\times 10^9)(75{,}0\times 10^{-6})(1{,}00)}{(1{,}00^2 + 0{,}100^2)^{3/2}} = 6{,}64 \times 10^5\,\text{N/C}$

**Errore comune:** il campo sull'asse di un anello **non** è $kQ/x^2$: per $x$ piccole l'approssimazione puntiforme fallisce, mentre per $x \gg a$ la formula tende a $kQ/x^2$ (campo di una carica puntiforme). Il massimo si ha per $x = a/\sqrt{2}$.

### Risultato

$$\boxed{E(1{,}00\,\text{cm}) = 6{,}64 \times 10^6\ \text{N/C},\quad E(5{,}00\,\text{cm}) = 2{,}41 \times 10^7\ \text{N/C}}$$

$$\boxed{E(30{,}0\,\text{cm}) = 6{,}39 \times 10^6\ \text{N/C},\quad E(100\,\text{cm}) = 6{,}64 \times 10^5\ \text{N/C}}$$

---

## Esercizio 2 — Flusso attraverso una superficie ruotata (Cap. 23)

### Testo

Una superficie piana di area $3{,}20\,\text{m}^2$ viene ruotata in un campo elettrico uniforme di intensità $E = 6{,}20 \times 10^5\,\text{N/C}$. Determina il flusso elettrico attraverso quest'area (a) quando il campo è perpendicolare alla superficie e (b) quando il campo è parallelo alla superficie.

### Soluzione

Il flusso è definito come $\Phi_E = \vec{E} \cdot \vec{A} = EA\cos\theta$, dove $\theta$ è l'angolo tra il campo e la **normale** alla superficie.

- (a) Campo perpendicolare alla superficie: la normale è parallela al campo, $\theta = 0$:

$$\Phi_E = EA = (6{,}20\times 10^5)(3{,}20) = 1{,}98 \times 10^6\,\text{N·m}^2/\text{C}$$

- (b) Campo parallelo alla superficie: la normale è perpendicolare al campo, $\theta = 90^\circ$:

$$\Phi_E = EA\cos 90^\circ = 0$$

**Errore comune:** $\theta$ è l'angolo tra il campo e il *versore normale* alla superficie, non tra il campo e la superficie stessa: "parallelo alla superficie" significa $\theta = 90^\circ$ e flusso nullo.

### Risultato

$$\boxed{\Phi_{E,\perp} = 1{,}98 \times 10^6\,\text{N·m}^2/\text{C},\qquad \Phi_{E,\parallel} = 0}$$

---

## Esercizio 3 — Carica al centro di un cubo (Cap. 23)

### Testo

Una carica di $170\,\mu\text{C}$ è al centro di un cubo di spigolo $80{,}0\,\text{cm}$. (a) Determina il flusso totale attraverso ciascuna faccia del cubo. (b) Determina il flusso attraverso l'intera superficie del cubo. (c) Le risposte cambierebbero se la carica fosse spostata all'interno del cubo ma non al centro?

### Soluzione

- **(b) Flusso totale.** Per Gauss, il flusso attraverso una superficie chiusa dipende solo dalla carica racchiusa:

$$\Phi_{\text{tot}} = \oint \vec{E}\cdot d\vec{A} = \frac{q_{\text{int}}}{\varepsilon_0} = \frac{170 \times 10^{-6}}{8{,}85 \times 10^{-12}} = 1{,}92 \times 10^7\,\text{N·m}^2/\text{C}$$

- **(a) Flusso per faccia.** Per simmetria (carica al centro) il flusso si ripartisce equamente tra le sei facce:

$$\Phi_{\text{faccia}} = \frac{\Phi_{\text{tot}}}{6} = \frac{1{,}92\times 10^7}{6} = 3{,}20 \times 10^6\,\text{N·m}^2/\text{C}$$

- **(c)** Se la carica viene spostata, il flusso totale **non cambia** (dipende solo da $q_{\text{int}}$), ma il flusso sulle singole facce non è più uniforme.

**Errore comune:** lo spigolo $80{,}0\,\text{cm}$ non entra nel calcolo del flusso totale: Gauss dipende solo dalla carica racchiusa.

### Risultato

$$\boxed{\Phi_{\text{faccia}} = 3{,}20 \times 10^6\,\text{N·m}^2/\text{C},\qquad \Phi_{\text{tot}} = 1{,}92 \times 10^7\,\text{N·m}^2/\text{C}}$$

---

## Esercizio 4 — Campo di un grande piano carico (Cap. 23)

### Testo

Un grande piano orizzontale di carica possiede una carica per unità di area di $9{,}00\,\mu\text{C/m}^2$. Determina il campo elettrico immediatamente sopra la parte centrale del piano.

### Soluzione

Per un piano infinito (o molto esteso) uniformemente carico, il campo è uniforme, perpendicolare al piano e vale:

$$E = \frac{\sigma}{2\varepsilon_0} = \frac{9{,}00\times 10^{-6}}{2\,(8{,}85\times 10^{-12})} = 5{,}08 \times 10^5\,\text{N/C}$$

Il verso è uscente dal piano, quindi verso l'alto sopra il piano (carica positiva).

**Errore comune:** il campo di un piano singolo è $\sigma/2\varepsilon_0$, mentre tra le armature di un condensatore (due piani opposti) è $\sigma/\varepsilon_0$: i campi dei due piani si sommano.

### Risultato

$$\boxed{E = 5{,}08 \times 10^5\,\text{N/C}\ \text{(verso l'alto)}}$$

---

## Esercizio 5 — Filamento carico e cilindro di cartone (Cap. 23)

### Testo

Un filamento rettilineo uniformemente carico di lunghezza $7{,}00\,\text{m}$ possiede una carica totale positiva di $2{,}00\,\mu\text{C}$. Un cilindro di cartone non carico di lunghezza $2{,}00\,\text{cm}$ e raggio $10{,}0\,\text{cm}$ circonda il filamento al suo centro, con il filamento come asse del cilindro. Usando approssimazioni ragionevoli, determina (a) il campo elettrico sulla superficie del cilindro e (b) il flusso elettrico totale attraverso il cilindro.

### Soluzione

- **(a) Campo sulla superficie.** La densità lineare di carica è $\lambda = Q/L = (2{,}00\,\mu\text{C})/(7{,}00\,\text{m}) = 2{,}86 \times 10^{-7}\,\text{C/m}$. Nel tratto centrale il filamento è approssimabile come infinito, quindi sulla superficie del cilindro ($r = 10{,}0\,\text{cm}$):

$$E = \frac{\lambda}{2\pi\varepsilon_0 r} = \frac{2{,}86\times 10^{-7}}{2\pi(8{,}85\times 10^{-12})(0{,}100)} = 5{,}14 \times 10^4\,\text{N/C}$$

- **(b) Flusso.** La superficie del cilindro è laterale (i tappi, perpendicolari al filamento, hanno campo parallelo e flusso nullo). Il flusso è $\Phi_E = E\,A_{\text{laterale}} = E\,(2\pi r L)$:

$$\Phi_E = \frac{\lambda}{2\pi\varepsilon_0 r}\,(2\pi r L) = \frac{\lambda L}{\varepsilon_0} = \frac{(2{,}86\times 10^{-7})(0{,}0200)}{8{,}85\times 10^{-12}} = 645\,\text{N·m}^2/\text{C}$$

### Risultato

$$\boxed{E = 5{,}14 \times 10^4\,\text{N/C},\qquad \Phi_E = 645\,\text{N·m}^2/\text{C}}$$

---

## Esercizio 6 — Sfera isolante a densità volumetrica uniforme (Cap. 23)

### Testo

Una sfera solida di raggio $40{,}0\,\text{cm}$ possiede una carica totale positiva di $26{,}0\,\mu\text{C}$ uniformemente distribuita in tutto il suo volume. Calcola il modulo del campo elettrico a (a) $0\,\text{cm}$, (b) $10{,}0\,\text{cm}$, (c) $40{,}0\,\text{cm}$ e (d) $60{,}0\,\text{cm}$ dal centro della sfera.

### Soluzione

La densità volumetrica di carica è:

$$\rho = \frac{Q}{\tfrac{4}{3}\pi R^3} = \frac{26{,}0\times 10^{-6}}{\tfrac{4}{3}\pi(0{,}400)^3} = 9{,}70 \times 10^{-5}\,\text{C/m}^3$$

Per una sfera gaussiana di raggio $r$ si applica $\oint \vec{E}\cdot d\vec{A} = q_{\text{int}}/\varepsilon_0$.

- **(a) $r = 0$**: nessuna carica racchiusa, quindi $E = 0$.

- **(b) $r = 10{,}0\,\text{cm} < R$**: la carica racchiusa è $\rho\,\tfrac{4}{3}\pi r^3$, quindi:

$$E = \frac{\rho r}{3\varepsilon_0} = \frac{(9{,}70\times 10^{-5})(0{,}100)}{3(8{,}85\times 10^{-12})} = 3{,}65 \times 10^5\,\text{N/C}$$

- **(c) $r = 40{,}0\,\text{cm} = R$** (sulla superficie): tutta la carica è racchiusa:

$$E = k\frac{Q}{R^2} = 8{,}99\times 10^9\,\frac{26{,}0\times 10^{-6}}{(0{,}400)^2} = 1{,}46 \times 10^6\,\text{N/C}$$

- **(d) $r = 60{,}0\,\text{cm} > R$**: all'esterno la sfera equivale a una carica puntiforme:

$$E = k\frac{Q}{r^2} = 8{,}99\times 10^9\,\frac{26{,}0\times 10^{-6}}{(0{,}600)^2} = 6{,}49 \times 10^5\,\text{N/C}$$

**Errore comune:** all'interno di una distribuzione uniforme il campo cresce linearmente con $r$ ($E \propto r$), non diminuisce: la diminuzione inizia solo all'esterno ($E \propto 1/r^2$).

### Risultato

$$\boxed{E(0) = 0,\quad E(10{,}0\,\text{cm}) = 3{,}65 \times 10^5\,\text{N/C},\qquad E(40{,}0\,\text{cm}) = 1{,}46 \times 10^6\,\text{N/C}}$$

$$\boxed{E(60{,}0\,\text{cm}) = 6{,}49 \times 10^5\,\text{N/C}}$$

---

## Esercizio 7 — Energia immagazzinata in un condensatore (Cap. 25)

### Testo

Un condensatore da $3{,}00\,\mu\text{F}$ è collegato a una batteria da $12{,}0\,\text{V}$. (a) Quanta energia è immagazzinata? (b) Se il condensatore fosse stato collegato a una batteria da $6{,}00\,\text{V}$, quanta energia sarebbe stata immagazzinata?

### Soluzione

L'energia immagazzinata in un condensatore carico è:

$$U = \tfrac{1}{2}C(\Delta V)^2$$

- (a) Con $\Delta V = 12{,}0\,\text{V}$:

$$U = \tfrac{1}{2}(3{,}00\times 10^{-6})(12{,}0)^2 = 2{,}16 \times 10^{-4}\,\text{J} = 216\,\mu\text{J}$$

- (b) Con $\Delta V = 6{,}00\,\text{V}$:

$$U = \tfrac{1}{2}(3{,}00\times 10^{-6})(6{,}00)^2 = 5{,}40 \times 10^{-5}\,\text{J} = 54{,}0\,\mu\text{J}$$

**Errore comune:** l'energia dipende dal **quadrato** della tensione: dimezzando $\Delta V$ l'energia si riduce a un quarto, non a metà.

### Risultato

$$\boxed{U_a = 216\,\mu\text{J},\qquad U_b = 54{,}0\,\mu\text{J}}$$

---

## Esercizio 8 — Inserimento di un dielettrico (Cap. 25)

### Testo

La tensione ai capi di un condensatore a piastre parallele riempite d'aria è misurata a $85{,}0\,\text{V}$. Quando si inserisce un dielettrico che riempie completamente lo spazio tra le piastre, la tensione scende a $25{,}0\,\text{V}$. (a) Qual è la costante dielettrica del materiale inserito? (b) Riesci a identificare il dielettrico? Se sì, quale? (c) Se il dielettrico non riempie completamente lo spazio tra le piastre, cosa puoi concludere sulla tensione tra le piastre?

### Soluzione

- **(a) Costante dielettrica.** La batteria viene scollegata prima dell'inserimento, quindi la carica $Q$ resta costante. La capacità aumenta di un fattore $\kappa$, quindi $C = \kappa C_0$, e poiché $Q = C\Delta V$:

$$Q = C_0\Delta V_0 = C\Delta V \;\Rightarrow\; \kappa C_0\,\Delta V = C_0 \Delta V_0 \;\Rightarrow\; \kappa = \frac{\Delta V_0}{\Delta V} = \frac{85{,}0}{25{,}0} = 3{,}40$$

- **(b) Identificazione.** Dalla tabella dei dielettrici, il materiale con $\kappa = 3{,}40$ è il **Plexiglas** (plexiglas).

- **(c)** Se il dielettrico non riempie completamente lo spazio tra le piastre, la capacità finale è compresa tra $C_0$ e $\kappa C_0$, quindi la tensione è compresa tra $25{,}0\,\text{V}$ e $85{,}0\,\text{V}$: più piccolo è il volume occupato dal dielettrico, più la tensione si avvicina a $85{,}0\,\text{V}$.

**Errore comune:** la relazione $\kappa = \Delta V_0/\Delta V$ vale solo a carica costante (condensatore isolato). Se invece la batteria resta collegata, la tensione non cambia e a variare è la carica.

### Risultato

$$\boxed{\kappa = 3{,}40\ \text{(Plexiglas)},\qquad 25{,}0\,\text{V} < \Delta V < 85{,}0\,\text{V}\ \text{(riempimento parziale)}}$$

---

*Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II — Problemi svolti: Cap. 23 (P23.3, P23.11, P23.16, P23.27, P23.29, P23.33) e Cap. 25 (P25.17, P25.26).*
