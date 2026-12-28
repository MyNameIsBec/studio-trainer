# Fisica II — Induttanza e Onde Elettromagnetiche

*Scheda di trasparenza — Appunti 31 & 33. Argomenti: autoinduzione, circuiti RL, energia del campo magnetico, mutua induzione, circuiti LC/RLC, corrente di spostamento, equazioni di Maxwell, esperimento di Hertz, spettro EM.*

---

## 1. Autoinduzione e induttanza

### Autoflusso e coefficiente di autoinduzione

Un circuito di forma qualunque percorso da corrente produce un campo magnetico (legge di Ampère). Il flusso di questo campo concatenato col circuito stesso si chiama **autoflusso**:

$$\Phi_B = L\,i$$

dove $L$ è il **coefficiente di autoinduzione** o **induttanza**, con unità di misura **henry** ($1\,\text{H} = 1\,\text{Wb/A}$). Quando l'induttanza è concentrata in un tratto particolare del circuito (es. un solenoide), quel tratto si designa **induttore**.

### f.e.m. autoindotta

Se la corrente che circola in un induttore varia nel tempo, si manifesta una f.e.m. indotta ai suoi capi (legge di Faraday):

$$\mathcal{E}_L = -\frac{d\Phi_B}{dt} = -L\frac{di}{dt}$$

### Relazione tensione–corrente (convenzione degli utilizzatori)

Secondo la convenzione degli utilizzatori (o riferimento associato), la corrente entra nel bipolo dal terminale a potenziale maggiore; per un induttore:

$$\Delta V_L = L\frac{di}{dt}$$

La relazione $\mathcal{E}_L = L\,di/dt$ è in accordo con la **legge di Lenz**:

- se la corrente **cresce** ($di/dt > 0$), il terminale da cui entra la corrente è a potenziale maggiore: la f.e.m. indotta si oppone all'aumento e tende a far circolare corrente in verso opposto;
- se la corrente **diminuisce** ($di/dt < 0$), la polarità della f.e.m. autoindotta si inverte e tende a far circolare corrente nello stesso verso, contrastando la diminuzione.

**Errore comune:** l'induttore non si oppone alla *corrente* ma alla *variazione* della corrente: in continua ($di/dt = 0$) si comporta come un cortocircuito ideale.

### Induttanza di un solenoide (aria)

Per un solenoide di lunghezza $l$, $N$ spire (o $n = N/l$ spire per unità di lunghezza) e sezione $A$:

$$L = \frac{\Phi_B}{i} = \mu_0\frac{N^2}{l}A = \mu_0 n^2 A l$$

---

## 2. Circuiti RL

L'induttore produce una **forza controelettromotrice** (f.e.m. che tende a ridurre la corrente che lo alimenta): si oppone alle variazioni della corrente e rende il circuito **"pigro"**, lento a reagire ai cambiamenti di tensione.

### Chiusura dell'interruttore (crescita della corrente)

Considerando un circuito con batteria $\mathcal{E}$, resistenza $R$ e induttanza $L$ in serie, con $S_1$ chiuso a $t = 0$:

$$\mathcal{E} = iR + \mathcal{E}_L = iR + L\frac{di}{dt}, \qquad \frac{di}{dt} + \frac{i}{\tau} = \frac{\mathcal{E}}{L}$$

con costante di tempo:

$$\tau = \frac{L}{R}$$

Soluzione (crescita esponenziale):

$$i(t) = \frac{\mathcal{E}}{R}\left(1 - e^{-t/\tau}\right)$$

- per $t \to \infty$: $i \to \mathcal{E}/R$ (valore stazionario, induttore = cortocircuito);
- per $t = \tau$: $i = 0{,}632\,I_{max}$.

### Apertura/commutazione (decrescita della corrente)

Se l'interruttore $S_2$ viene spostato nella posizione in cui si ha $iR + \mathcal{E}_L = 0$, con condizione iniziale $i(0) = \mathcal{E}/R$:

$$iR + L\frac{di}{dt} = 0 \quad\Rightarrow\quad i(t) = \frac{\mathcal{E}}{R}\,e^{-t/\tau}$$

La differenza di potenziale ai capi dell'induttore:

$$\Delta V_L = L\frac{di}{dt} = -\mathcal{E}\,e^{-t/\tau}$$

La f.e.m. autoindotta ha quindi segno opposto al caso di crescita: a $t = 0^+$ vale $-\mathcal{E}$, così che la corrente mantenga il valore che aveva per $t < 0$. La corrente, in un induttore, **non può variare istantaneamente**.

### Esempio: tempo di dimezzamento

Nel circuito RL di Figura, quando la differenza di potenziale ai capi del resistore uguaglia quella ai capi dell'induttore ($\Delta V_R = \Delta V_L$):

$$\mathcal{E}\left(1 - e^{-t/\tau}\right) = \mathcal{E}e^{-t/\tau} \quad\Rightarrow\quad e^{-t/\tau} = \frac{1}{2} \quad\Rightarrow\quad t_{1/2} = \tau\ln 2 = 0{,}693\,\tau$$

$t_{1/2}$ è il tempo di dimezzamento di una grandezza che decade esponenzialmente.

### Esercizio svolto: bobina reale ($R$ del filo)

Il circuito equivalente di una bobina è un'induttanza $L$ in serie con la resistenza $R$ del filo conduttore. Nell'intervallo $\Delta t$ la corrente raggiunge l'80% del valore massimo $\mathcal{E}/R$:

$$\frac{\mathcal{E}}{R}\left(1 - e^{-\Delta t/\tau}\right) = 0{,}8\,\frac{\mathcal{E}}{R} \quad\Rightarrow\quad e^{-\Delta t/\tau} = 0{,}2$$

Cortocircuitando la batteria, la corrente decresce con la stessa costante di tempo $\tau$: per $t = \Delta t$ vale $0{,}2\,I_{max}$ (20%), per $t = 2\Delta t$ vale $0{,}04\,I_{max}$ (4%).

### Esercizio svolto: lampadina alimentata a 120 V che lampeggia a 12 V

Una lampadina da **40 W** alimentata a **120 V**: $I_{v,max} = \frac{40}{120} = 0{,}33\,\text{A}$ e $R_v = \frac{120}{0{,}33} = 360\,\Omega$. Alimentata a 12 V con l'interruttore chiuso da molto tempo, la corrente nell'induttore è $I_L = 12/R_2$; all'apertura dell'interruttore ($t = 0$) la corrente nella lampada è $I_v = \frac{12}{R_2}e^{-t/\tau}$, con $\tau = \frac{L}{R_2 + R_v}$.

- **Resistenza $R_2$** affinché la lampadina lampeggi inizialmente alla stessa luminosità che avrebbe a 120 V: imponendo $\frac{12}{R_2} = 0{,}33\,\text{A}$:

$$R_2 = 36{,}0\,\Omega$$

- **Induttanza $L$** per mantenere la corrente sopra il 50% del valore iniziale per 2,00 s dopo l'apertura: imponendo $t_{1/2} = \tau\ln 2 = 2{,}00\,\text{s}$:

$$L = \frac{(R_2 + R_v)\,2{,}00}{\ln 2} = \frac{396 \times 2{,}00}{0{,}693} = 1143\,\text{H}$$

---

## 3. Energia in un campo magnetico

Moltiplicando l'equazione del circuito per $i$, la potenza fornita all'induttore risulta $dU_B/dt = L\,i\,di/dt$; l'**energia immagazzinata in un induttore** è:

$$U_B = \frac{1}{2}L\,i^2$$

### Densità di energia magnetica

Per un solenoide (campo $B = \mu_0 n i$, induttanza $L = \mu_0 n^2 A l$) si ricava:

$$u_B = \frac{B^2}{2\mu_0} \qquad (\text{J/m}^3)$$

da confrontare con la densità di energia elettrica $u_E = \frac{1}{2}\varepsilon_0 E^2$.

---

## 4. Mutua induttanza

Il flusso magnetico che attraversa un circuito spesso varia a causa delle variazioni di corrente in circuiti vicini: il processo è la **mutua induzione**. Si definisce il **coefficiente di mutua induzione** $M_{12}$ della bobina 2 rispetto alla bobina 1:

$$\Phi_{12} = M_{12}\,i_1$$

Se $i_1$ varia, la f.e.m. indotta nella bobina 2 (legge di Faraday):

$$\mathcal{E}_2 = -M_{12}\frac{di_1}{dt}$$

Analogamente $\mathcal{E}_1 = -M_{21}\frac{di_2}{dt}$. Si dimostra che:

$$M_{12} = M_{21} = M$$

**Errore comune:** $M$ non è una proprietà di un singolo circuito ma dell'**accoppiamento** tra due circuiti: dipende dalla geometria e dall'orientamento relativo, non dalla corrente.

---

## 5. Oscillazioni in un circuito LC

Nel condensatore è immagazzinata l'energia elettrica $U_E = \frac{1}{2}\frac{q^2}{C}$, nell'induttore quella magnetica $U_B = \frac{1}{2}L i^2$. Supponendo il circuito ideale (non irraggia energia), l'energia totale si conserva: $\Delta U_E + \Delta U_B = 0$. L'equazione per $q$ ha la stessa forma del moto armonico semplice, con **frequenza propria del circuito LC**:

$$\omega = \frac{1}{\sqrt{LC}}, \qquad f = \frac{1}{2\pi\sqrt{LC}}$$

La carica oscilla armonicamente: $q(t) = Q_{max}\cos(\omega t + \phi)$.

Le differenze di potenziale:

$$\Delta V_C = \frac{q}{C} = \Delta V_{C,max}\cos(\omega t + \phi), \qquad \Delta V_L = L\frac{di}{dt} = -L I_{max}\omega\cos(\omega t + \phi)$$

- $\Delta V_C$ e $q$ sono **sfasate di 90°** rispetto alla corrente;
- conservazione dell'energia: $\frac{1}{2}\frac{Q_{max}^2}{C} = \frac{1}{2}L I_{max}^2$;
- la carica *accelera* ($d^2q/dt^2 \ne 0$), quindi il circuito **irraggia** onde elettromagnetiche (trasporto di energia con densità $\frac{1}{2}\varepsilon E^2 + \frac{1}{2}\frac{B^2}{\mu_0}$);
- nei circuiti LC reali i conduttori hanno resistenza non nulla → perdite per effetto Joule.

---

## 6. Circuito RLC

Il circuito RLC serie (induttore + condensatore + resistore) è l'analogo dell'**oscillatore armonico smorzato**: la resistenza rappresenta tutte le perdite del circuito e il condensatore ha carica iniziale $Q_{max}$. L'energia oscilla tra condensatore e induttore decrescendo esponenzialmente a causa dell'effetto Joule.

---

## 7. Corrente di spostamento e legge di Ampère-Maxwell

### Il fallimento della legge di Ampère

Durante la carica di un condensatore, la corrente di conduzione $I = dq/dt$ scorre nel filo ma **non** nello spazio tra le armature. Considerando due superfici $S_1$ (attraversata dal filo) e $S_2$ (semisfera tra le armature) aventi lo stesso contorno $P$, la legge di Ampère darebbe $\oint\vec{B}\cdot d\vec{l} = \mu_0 I$ per $S_1$ ma $0$ per $S_2$: contraddizione.

### Definizione

Maxwell postulò un termine aggiuntivo, la **corrente di spostamento**:

$$I_d = \varepsilon_0\frac{d\Phi_E}{dt}$$

Per il condensatore, con $E = q/(\varepsilon_0 A)$: $\Phi_E = \iint\vec{E}\cdot d\vec{A} = q/\varepsilon_0$, quindi

$$I_d = \varepsilon_0\frac{d}{dt}\left(\frac{q}{\varepsilon_0}\right) = \frac{dq}{dt} = I$$

La corrente di spostamento tra le armature è **esattamente uguale** alla corrente di conduzione nei fili.

### Legge di Ampère-Maxwell

$$\oint \vec{B}\cdot d\vec{l} = \mu_0\left(I + \varepsilon_0\frac{d\Phi_E}{dt}\right)$$

La corrente di conduzione ai capi di un condensatore di capacità $C$ è $I = C\frac{d\Delta V_C}{dt}$.

### Esercizio svolto: campo magnetico tra le armature

Tra le armature di raggio $R = 10\,\text{cm}$ di un condensatore il campo $E$ è uniforme e perpendicolare; scorre una corrente $I = 0{,}200\,\text{A}$:

$$\frac{dE}{dt} = \frac{I}{\varepsilon_0 A} = \frac{0{,}200}{8{,}85\times10^{-12}\times\pi\times0{,}010} = 7{,}19\times10^{11}\ \text{V/(m}\cdot\text{s)}$$

Il dato sulla distanza tra le armature non è necessario. Applicando Ampère-Maxwell a un percorso circolare di raggio $r < R$ ($I_d = \varepsilon_0\pi r^2 dE/dt$):

$$2\pi r B = \mu_0\varepsilon_0\pi r^2\frac{dE}{dt} \quad\Rightarrow\quad B = \frac{\mu_0\varepsilon_0}{2}\,r\,\frac{dE}{dt}$$

Per $r = 5{,}00\,\text{cm}$:

$$B = \frac{4\pi\times10^{-7}\times8{,}85\times10^{-12}}{2}\times0{,}05\times7{,}19\times10^{11} = \mathbf{2{,}00\times10^{-7}\ \text{T}}$$

---

## 8. Equazioni di Maxwell e scoperte di Hertz

### Equazioni di Maxwell nel vuoto senza cariche né correnti

| Equazione | Nome |
|-----------|------|
| $\oint\vec{E}\cdot d\vec{A} = 0$ | Gauss per il campo elettrico |
| $\oint\vec{B}\cdot d\vec{A} = 0$ | Gauss per il campo magnetico |
| $\oint\vec{E}\cdot d\vec{l} = -\frac{d\Phi_B}{dt}$ | Faraday-Lenz |
| $\oint\vec{B}\cdot d\vec{l} = \mu_0\varepsilon_0\frac{d\Phi_E}{dt}$ | Ampère-Maxwell |

Si noti la **simmetria** delle equazioni nello spazio libero: combinando Faraday e Ampère-Maxwell si ottengono equazioni d'onda per $\vec{E}$ e $\vec{B}$; nel vuoto ($q = 0$, $I = 0$) la velocità di propagazione delle onde è uguale alla velocità della luce:

$$c = \frac{1}{\sqrt{\mu_0\varepsilon_0}} \approx 3{,}00\times10^8\ \text{m/s}$$

Questo risultato condusse Maxwell a ipotizzare che la **luce** fosse radiazione elettromagnetica.

### Esperimento di Hertz

Hertz verificò le equazioni di Maxwell: una bobina alimenta due sfere metalliche a piccolissima distanza (trasmettitore). Quando il campo elettrico supera la rigidità dielettrica dell'aria ($3\times10^6\ \text{V/m}$), tra le sfere si genera una **scarica**: gli elettroni accelerano e ionizzano le molecole d'aria per collisione (ionizzazione a valanga); l'aria ionizzata diventa conduttrice e la scarica oscilla ad alta frequenza. L'apparato è elettricamente equivalente a un **circuito LC** (induttanza della bobina, capacità delle sfere).

### Spettro elettromagnetico

Lo spettro EM è **continuo** e non ha divisioni nette tra i tipi di onde; tutti i tipi sono prodotti dallo stesso fenomeno: **cariche accelerate**. I nomi delle regioni servono solo a descrivere l'intervallo di frequenze/lunghezze d'onda.

---

## Riepilogo

| Argomento | Formula |
|-----------|---------|
| Autoflusso | $\Phi_B = Li$ |
| f.e.m. autoindotta | $\mathcal{E}_L = -L\frac{di}{dt}$ |
| Solenoide | $L = \mu_0\frac{N^2}{l}A$ |
| Circuito RL (crescita) | $i = \frac{\mathcal{E}}{R}\left(1 - e^{-t/\tau}\right)$, $\tau = L/R$ |
| Circuito RL (decrescita) | $i = \frac{\mathcal{E}}{R}e^{-t/\tau}$ |
| Tempo di dimezzamento | $t_{1/2} = \tau\ln 2 = 0{,}693\,\tau$ |
| Energia induttore | $U_B = \frac{1}{2}Li^2$ |
| Densità di energia magnetica | $u_B = \frac{B^2}{2\mu_0}$ |
| Mutua induzione | $\mathcal{E}_2 = -M\frac{di_1}{dt}$, $M_{12} = M_{21}$ |
| Circuito LC | $\omega = 1/\sqrt{LC}$ |
| Corrente di spostamento | $I_d = \varepsilon_0\frac{d\Phi_E}{dt}$ |
| Ampère-Maxwell | $\oint\vec{B}\cdot d\vec{l} = \mu_0\left(I + \varepsilon_0\frac{d\Phi_E}{dt}\right)$ |
| Velocità delle onde EM | $c = 1/\sqrt{\mu_0\varepsilon_0}$ |

**Errore comune:** l'induttore si oppone alle *variazioni* di corrente, non alla corrente: in regime stazionario è un cortocircuito ($\Delta V_L = 0$), ed è la corrente a non poter cambiare istantaneamente.
