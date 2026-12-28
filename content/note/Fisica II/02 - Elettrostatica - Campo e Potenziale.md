# Fisica II — Elettrostatica: Campo e Potenziale

*Scheda di trasparenza — 9 ore di lezione. Argomenti: cariche, Coulomb, campo elettrico, potenziale, dipolo.*

---

## 1. Carica elettrica e struttura della materia

### Proprietà fondamentali

- La carica è **quantizzata**: multipli interi della carica elementare $e = 1{,}60 \times 10^{-19}\,\text{C}$
- Esistono due segni: **positiva** e **negativa**; cariche uguali si respingono, diverse si attraggono
- La carica è **conservata** (non si crea né si distrugge, si trasferisce)

### Struttura elettronica della materia

| Particella | Carica | Massa |
|------------|--------|-------|
| Protone | $+e$ | $1{,}67 \times 10^{-27}\,\text{kg}$ |
| Elettrone | $-e$ | $9{,}11 \times 10^{-31}\,\text{kg}$ |
| Neutrone | $0$ | $1{,}67 \times 10^{-27}\,\text{kg}$ |

### Conduttori e isolanti

| Tipo | Caratteristiche |
|------|-----------------|
| **Conduttori** | Elettroni liberi (di conduzione) che si muovono facilmente: metalli |
| **Isolanti** | Tutti gli elettroni sono legati: vetro, plastica, gomma |

### Elettroscopio a foglie d'oro

Strumento per rivelare la presenza di carica: due foglie metalliche poste in un contenitore; se caricate, si respingono e si allontanano. Permette di distinguere conduttori da isolanti.

### Metodi di elettrizzazione

Qualsiasi metodo consiste nel rompere l'equilibrio tra elettroni e protoni degli atomi, asportando elettroni a spese di una certa energia che si ritrova come energia potenziale elettrica.

| Metodo | Descrizione |
|--------|-------------|
| **Strofinio** | La bacchetta di ambra (o vetro) attrae corpi leggeri; importanza soprattutto storica (il lavoro di strofinio è in gran parte attrito) |
| **Contatto** | Una sfera carica tocca una sfera neutra: parte dell'eccesso di elettroni passa all'altra sfera, che si elettrizza dello stesso segno |
| **Induzione** | Un corpo carico avvicinato (senza contatto) a un conduttore neutro provoca la separazione delle cariche; se il conduttore viene collegato a **terra** e poi scollegato, resta con carica di segno opposto a quella della bacchetta |
| **Piezoelettricità** | Cristalli (quarzo, tormalina) sottoposti a compressione/trazione presentano regioni opposte cariche di segno contrario (usati come elementi selettivi di frequenza negli oscillatori) |
| **Effetto termoelettronico** | Emissione di elettroni da un metallo riscaldato ad alta temperatura (catodo delle valvole termoioniche) |
| **Effetto fotoelettrico** | Emissione di elettroni da una superficie metallica colpita da radiazione di lunghezza d'onda inferiore a una soglia $\lambda_c$ caratteristica (base delle celle fotovoltaiche) |

La **terra** è un serbatoio infinito di carica: negli impianti elettrici tutte le parti metalliche sono collegate a terra (filo giallo-verde) per impedire l'accumulo di carica.

**Errore comune:** la carica per induzione dei conduttori e la *polarizzazione* degli isolanti sono processi diversi: nel conduttore le cariche libere si separano macroscopicamente; nell'isolante i centri di carica delle molecole si spostano leggermente, creando uno strato superficiale di carica.

---

## 2. Legge di Coulomb

### Enunciato

*La forza tra due cariche puntiformi è direttamente proporzionale al prodotto delle cariche e inversamente proporzionale al quadrato della distanza:*

$$F = k\frac{|q_1||q_2|}{r^2}, \qquad k = \frac{1}{4\pi\varepsilon_0} = 8{,}99 \times 10^9\,\text{N}\cdot\text{m}^2/\text{C}^2$$

dove $\varepsilon_0 = 8{,}85 \times 10^{-12}\,\text{C}^2/(\text{N}\cdot\text{m}^2)$ è la **permittività del vuoto**.

### Forma vettoriale

$$\vec{F}_{12} = \frac{1}{4\pi\varepsilon_0}\frac{q_1 q_2}{r^2}\,\hat{r}_{12}$$

dove $\hat{r}_{12}$ è il versore che va da $q_1$ a $q_2$.

**Errore comune:** nelle formule vettoriali il segno delle cariche va incluso nel prodotto $q_1 q_2$: se il prodotto è negativo la forza è attrattiva, se positivo repulsiva.

---

## 3. Campo elettrostatico

### Definizione

*Il campo elettrico in un punto è la forza per unità di carica di prova positiva $q_0$ posta in quel punto:*

$$\vec{E} = \frac{\vec{F}}{q_0}$$

Unità di misura: $\text{N/C} = \text{V/m}$.

### Campo di una carica puntiforme

$$\vec{E} = \frac{1}{4\pi\varepsilon_0}\frac{q}{r^2}\,\hat{r}$$

### Principio di sovrapposizione

Il campo totale è la **somma vettoriale** dei campi delle singole cariche:

$$\vec{E}_{tot} = \sum_i \vec{E}_i$$

### Distribuzioni continue di carica

Integrando sugli elementi infinitesimi $dq$:

$$\vec{E} = \frac{1}{4\pi\varepsilon_0}\int\frac{dq}{r^2}\,\hat{r}$$

| Tipo di distribuzione | Densità | Elemento $dq$ |
|-----------------------|---------|---------------|
| Lineare | $\lambda = dq/dl$ | $dq = \lambda\,dl$ |
| Superficiale | $\sigma = dq/dA$ | $dq = \sigma\,dA$ |
| Volumica | $\rho = dq/dV$ | $dq = \rho\,dV$ |

### Campo di un anello carico

Per un anello di raggio $R$ con densità lineare $\lambda$, sull'asse a distanza $z$ dal centro:

$$E_z = \frac{1}{4\pi\varepsilon_0}\frac{qz}{(R^2 + z^2)^{3/2}}$$

- Per $z \to 0$: $E_z = 0$ (le componenti perpendicolari si annullano per simmetria)
- Per $z \gg R$: $E_z \approx \frac{1}{4\pi\varepsilon_0}\frac{q}{z^2}$ (si comporta come carica puntiforme)

### Linee del campo elettrico

- Partono dalle cariche positive e terminano sulle negative
- La densità delle linee è proporzionale all'intensità di $\vec{E}$
- Non si intersecano mai

---

## 4. Lavoro, potenziale ed energia potenziale

### Campo conservativo

*Il campo elettrostatico è conservativo: il lavoro compiuto dalla forza elettrostatica per spostare una carica non dipende dal percorso ma solo dagli estremi.* Il lavoro su una traiettoria chiusa è nullo.

### Lavoro della forza elettrostatica

$$W = q_0\int_A^B \vec{E}\cdot d\vec{l}$$

### Differenza di potenziale (tensione)

$$V_B - V_A = -\int_A^B \vec{E}\cdot d\vec{l}$$

Unità di misura: $\text{volt}$ ($1\,\text{V} = 1\,\text{J/C}$).

### Potenziale di una carica puntiforme

$$V(r) = \frac{1}{4\pi\varepsilon_0}\frac{q}{r}$$

### Energia potenziale elettrica

Per due cariche puntiformi a distanza $r$:

$$U = \frac{1}{4\pi\varepsilon_0}\frac{q_1 q_2}{r}$$

### Energia elettrostatica di un sistema di cariche puntiformi

Somma su tutte le coppie (ogni coppia una volta):

$$U = \frac{1}{4\pi\varepsilon_0}\sum_{i<j}\frac{q_i q_j}{r_{ij}}$$

**Risultato:** $U > 0$ per un sistema che tende a respingersi (stato a energia maggiore), $U < 0$ se le cariche si attraggono (legame stabile).

---

## 5. Moto di una particella carica in un campo elettrico uniforme

Se la forza elettrica è l'unica forza agente, la particella di carica $q$ e massa $m$ subisce accelerazione costante:

$$\vec{a} = \frac{q\vec{E}}{m}$$

In un campo uniforme il moto è un moto con accelerazione costante. **Esempio (tubo a raggi catodici):** un elettrone entra tra le piastre di deflessione (lunghezza $L$, campo $E$) con velocità $v_x$; la deflessione all'uscita è:

$$y(x = L) = \frac{1}{2}\frac{eE}{m_e}\frac{L^2}{v_x^2}$$

Con $e = 1{,}60\times10^{-19}\,\text{C}$, $E = 200\,\text{N/C}$, $L = 0{,}20\,\text{m}$, $v_x = 3{,}00\times10^6\,\text{m/s}$:

$$y = \frac{1}{2}\frac{1{,}60\times10^{-19}\times200}{9{,}11\times10^{-31}}\left(\frac{0{,}20}{3{,}00\times10^6}\right)^2 = 7{,}81\ \text{cm}$$

**Risultato:** l'elettrone viene deviato di $7{,}81$ cm in direzione $y$ — se supera la distanza tra le piastre non raggiunge lo schermo fluorescente.

**Errore comune:** la forza gravitazionale tra particelle atomiche è trascurabile rispetto a quella elettrica ($F_e/F_g \approx 2\times10^{39}$ per l'atomo di idrogeno); inoltre la forza gravitazionale è solo attrattiva e **non** può essere schermata, mentre quella elettrica sì (gabbia di Faraday).

---

## 6. Modello classico dell'atomo di idrogeno

L'elettrone (carica $-e$) ruota attorno al protone (carica $+e$) tenuto dalla forza di Coulomb centrale:

$$F = \frac{1}{4\pi\varepsilon_0}\frac{e^2}{r^2} = \frac{m_e v^2}{r}$$

Da cui la velocità di equilibrio e l'energia totale del sistema:

$$U = -\frac{1}{4\pi\varepsilon_0}\frac{e^2}{r} < 0$$

L'energia negativa indica un sistema **legato**.

---

## 7. Dipolo elettrico

### Definizione

*Una coppia di cariche uguali e opposte $+q$ e $-q$ separate da una distanza $d$ forma un dipolo, caratterizzato dal momento di dipolo:*

$$\vec{p} = q\vec{d}$$

dove $\vec{d}$ va dalla carica negativa alla positiva. Unità: $\text{C}\cdot\text{m}$.

### Potenziale di un dipolo (lontano dal dipolo)

$$V(\vec{r}) = \frac{1}{4\pi\varepsilon_0}\frac{\vec{p}\cdot\hat{r}}{r^2}$$

### Campo di un dipolo sull'asse e sulla perpendicolare

Sull'asse (punto a distanza $r$ dal centro, $r \gg d$):

$$E_{asse} = \frac{1}{2\pi\varepsilon_0}\frac{p}{r^3}$$

Sulla retta perpendicolare:

$$E_{\perp} = \frac{1}{4\pi\varepsilon_0}\frac{p}{r^3}$$

**Errore comune:** il campo del dipolo decade come $1/r^3$, non come $1/r^2$: la carica netta è nulla e le due contribuzioni quasi si cancellano.

### Azioni meccaniche su un dipolo in campo uniforme

Il dipolo ruota finché $\vec{p}$ si allinea a $\vec{E}$. Il momento torcente:

$$\vec{\tau} = \vec{p}\times\vec{E}, \qquad |\vec{\tau}| = pE\sin\theta$$

### Energia potenziale di un dipolo in campo $\vec{E}$

$$U = -\vec{p}\cdot\vec{E} = -pE\cos\theta$$

Minima per $\theta = 0$ (dipolo allineato = equilibrio stabile), massima per $\theta = \pi$ (equilibrio instabile).

---

## 8. Elettronvolt

*Unità di energia usata in fisica atomica: energia acquistata da una carica elementare quando attraversa una differenza di potenziale di $1\,\text{V}$.*

$$1\,\text{eV} = 1{,}60 \times 10^{-19}\,\text{J}$$

**Esempio (tubo a raggi X):** un fascio di elettroni con velocità $v = 1{,}4\times10^8\,\text{m/s}$ ha energia cinetica

$$K = \frac{1}{2}m_e v^2 = 0{,}5\times9{,}11\times10^{-31}\times(1{,}4\times10^8)^2 = 8{,}9\times10^{-15}\,\text{J} = 5{,}5\times10^4\ \text{eV}$$

(il valore è minore di quello esatto perché si trascurano gli effetti relativistici).

---

## 9. Dal potenziale al campo

### Operatore gradiente

$$\vec{E} = -\nabla V$$

In coordinate cartesiane:

$$E_x = -\frac{\partial V}{\partial x}, \quad E_y = -\frac{\partial V}{\partial y}, \quad E_z = -\frac{\partial V}{\partial z}$$

### Superfici equipotenziali

- Sono sempre **perpendicolari** alle linee di campo
- Il campo punta da potenziali maggiori verso potenziali minori (massima diminuzione di $V$)
- Nessun lavoro è compiuto spostando una carica su una superficie equipotenziale

---

## Riepilogo

| Grandezza | Formula chiave |
|-----------|----------------|
| Forza di Coulomb | $F = \frac{1}{4\pi\varepsilon_0}\frac{q_1 q_2}{r^2}$ |
| Campo di carica puntiforme | $\vec{E} = \frac{1}{4\pi\varepsilon_0}\frac{q}{r^2}\hat{r}$ |
| Potenziale di carica puntiforme | $V = \frac{1}{4\pi\varepsilon_0}\frac{q}{r}$ |
| Energia di due cariche | $U = \frac{1}{4\pi\varepsilon_0}\frac{q_1 q_2}{r}$ |
| Campo → potenziale | $\vec{E} = -\nabla V$ |
| Momento di dipolo | $\vec{p} = q\vec{d}$ |
| Dipolo: energia in campo esterno | $U = -\vec{p}\cdot\vec{E}$ |

**Errore comune:** $V$ e $U$ sono grandezze diverse: $V$ è energia per unità di carica ($\text{J/C}$), $U$ è energia vera e propria ($\text{J}$).
