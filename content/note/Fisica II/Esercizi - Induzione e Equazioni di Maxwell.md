# Fisica II — Induzione e Equazioni di Maxwell — Esercizi dal Serway

*Esercizi svolti da Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II, capitolo 30. Valori calcolati con $\mu_0 = 4\pi \times 10^{-7}\,\text{T·m/A}$.*

---

## Esercizio 1 — Spira in un campo variabile (Cap. 30)

### Testo

Una spira circolare di filo di raggio $12{,}0\,\text{cm}$ è posta in un campo magnetico diretto perpendicolarmente al piano della spira. Se il campo diminuisce al ritmo di $0{,}0500\,\text{T/s}$ in un certo intervallo di tempo, determina l'intensità della fem indotta nella spira durante questo intervallo.

### Soluzione

La fem indotta è data dalla legge di Faraday $|\varepsilon| = |d\Phi_B/dt|$. Il flusso è $\Phi_B = BA$ (campo perpendicolare al piano), quindi:

$$|\varepsilon| = A\,\frac{dB}{dt} = \pi(0{,}120)^2\,(0{,}0500) = 2{,}26 \times 10^{-3}\,\text{V} = 2{,}26\,\text{mV}$$

**Errore comune:** la fem dipende dalla *derivata temporale* del campo, non dal valore di $B$: anche un campo molto intenso ma costante non induce alcuna fem.

### Risultato

$$\boxed{\varepsilon = 2{,}26\,\text{mV}}$$

---

## Esercizio 2 — Solenoide con corrente che varia nel tempo (Cap. 30)

### Testo

Un lungo solenoide ha $n = 400$ spire per metro e trasporta una corrente data da $I = 30{,}0\,(1 - e^{-1{,}50t})$, dove $I$ è in ampere e $t$ in secondi. Dentro il solenoide e coassiale con esso c'è una bobina di raggio $R = 6{,}00\,\text{cm}$ formata da $N = 250$ spire di filo sottile. Quale fem è indotta nella bobina dalla corrente variabile?

### Soluzione

Il campo nel solenoide è $B = \mu_0 n I$, quindi il flusso attraverso una spira della bobina è $\Phi_1 = B\,\pi R^2$. La fem totale sulle $N$ spire è:

$$\varepsilon = -N\frac{d\Phi_1}{dt} = -N\pi R^2 \mu_0 n \frac{dI}{dt}$$

La derivata della corrente è $\dfrac{dI}{dt} = 30{,}0\,(1{,}50)\,e^{-1{,}50t} = 45{,}0\,e^{-1{,}50t}$:

$$\varepsilon = -(250)\,\pi(0{,}0600)^2\,(4\pi\times 10^{-7})(400)(45{,}0)\,e^{-1{,}50t} = -(6{,}40\times 10^{-2}\,\text{V})\,e^{-1{,}50t}$$

$$\varepsilon = -(64{,}0\,\text{mV})\,e^{-1{,}50t}$$

**Errore comune:** le spire da contare sono quelle della *bobina* in cui si induce la fem ($N = 250$), non le spire del solenoide: la densità $n = 400$ spire/m del solenoide entra solo nel campo $B$.

### Risultato

$$\boxed{\varepsilon = -(64{,}0\,\text{mV})\,e^{-1{,}50t}}$$

---

## Esercizio 3 — Fem tra le estremità alari di un aereo (Cap. 30)

### Testo

Un piccolo aereo con apertura alare di $14{,}0\,\text{m}$ vola verso nord a $70{,}0\,\text{m/s}$ su una regione dove la componente verticale del campo magnetico terrestre è $1{,}20\,\mu\text{T}$ verso il basso. (a) Quale differenza di potenziale si sviluppa tra le estremità alari? (b) Quale estremità alare è a potenziale più alto? (c) Come cambierebbero le risposte se l'aereo virasse verso est? (d) Questa fem può alimentare una lampadina in cabina? Spiega.

### Soluzione

- **(a) Fem di moto.** Le ali tagliano le linee di campo verticali; solo la componente perpendicolare a velocità e apertura contribuisce (la componente verticale, perpendicolare a entrambe):

$$\varepsilon = B_{\perp} L v = (1{,}20\times 10^{-6})(14{,}0)(70{,}0) = 1{,}18 \times 10^{-3}\,\text{V} = 1{,}18\,\text{mV}$$

- **(b)** Usando $\vec{F} = q\vec{v}\times\vec{B}$ con $\vec{v}$ verso nord e $\vec{B}$ verso il basso: $\vec{v}\times\vec{B}$ punta verso ovest; per cariche positive la forza è verso ovest, quindi gli elettroni (negativi) si accumulano all'estremità ovest, lasciando l'estremità **est** a potenziale più alto.

- **(c)** Se l'aereo vola verso est, $\vec{v}$ è perpendicolare a $\vec{B}$ come prima, quindi la fem ha lo stesso modulo; la forza ora è verticale, quindi la differenza di potenziale si sviluppa tra **alto e basso** dell'aereo.

- **(d)** La fem è molto piccola ($\sim 1\,\text{mV}$) e il circuito non è chiuso: non può alimentare alcuna lampadina.

**Errore comune:** nella fem di moto conta solo la componente di $\vec{B}$ perpendicolare a $\vec{v}$ e $\vec{L}$: per un aereo in volo orizzontale la componente verticale è quella efficace.

### Risultato

$$\boxed{\varepsilon = 1{,}18\,\text{mV},\qquad \text{estremità est a potenziale più alto}}$$

---

## Esercizio 4 — Sbarra su binari (Cap. 30)

### Testo

Una sbarra conduttrice di lunghezza $\ell$ si muove verso destra su due binari senza attrito. Un campo magnetico uniforme, diretto nel foglio, ha intensità $0{,}300\,\text{T}$. Supponendo $R = 9{,}00\,\Omega$ e $\ell = 0{,}350\,\text{m}$, (a) a quale velocità costante deve muoversi la sbarra per produrre una corrente di $8{,}50\,\text{mA}$ nel resistore?

### Soluzione

La fem di moto è $\varepsilon = B\ell v$, e la corrente nel circuito è $I = \varepsilon/R$:

$$I = \frac{B\ell v}{R} \;\Rightarrow\; v = \frac{IR}{B\ell} = \frac{(8{,}50\times 10^{-3})(9{,}00)}{(0{,}300)(0{,}350)} = 0{,}729\,\text{m/s}$$

**Errore comune:** la corrente e la fem sono legate dalla legge di Ohm sulla resistenza $R$ del circuito; non confondere la forza magnetica sulla sbarra ($F = I\ell B$) con la fem indotta.

### Risultato

$$\boxed{v = 0{,}729\,\text{m/s}}$$

---

## Esercizio 5 — Generatore omopolare (Cap. 30)

### Testo

Un generatore omopolare (detto anche disco di Faraday) è costituito da un disco conduttore rotante con una spazzola fissa all'asse e una sulla circonferenza. Un campo magnetico uniforme è applicato perpendicolarmente al piano del disco. Il generatore in progetto avrà un campo $B = 0{,}900\,\text{T}$ e raggio del disco $r = 0{,}400\,\text{m}$; la fem desiderata è $\varepsilon = 25{,}0\,\text{V}$. Determina la velocità angolare richiesta del disco.

### Soluzione

Nel disco omopolare ogni elemento radiale a distanza $x$ dall'asse si muove con velocità $v = \omega x$; la fem tra asse e bordo è la somma dei contributi:

$$\varepsilon = \int_0^r B\,\omega x\,dx = \tfrac{1}{2}B\omega r^2 \;\Rightarrow\; \omega = \frac{2\varepsilon}{Br^2}$$

$$\omega = \frac{2(25{,}0)}{(0{,}900)(0{,}400)^2} = 347\,\text{rad/s} = 347\,\frac{60}{2\pi}\,\text{rev/min} = 3{,}32 \times 10^3\,\text{rev/min}$$

**Errore comune:** la velocità lineare varia lungo il raggio ($v = \omega x$): non si può usare $v = \omega r$ ovunque, occorre integrare.

### Risultato

$$\boxed{\omega = 347\,\text{rad/s} = 3{,}32 \times 10^3\,\text{giri/min}}$$

---

## Esercizio 6 — Alternatore: spira quadrata rotante (Cap. 30)

### Testo

La spira rotante di un generatore di corrente alternata è un quadrato di lato $10{,}0\,\text{cm}$. Essa ruota a $60{,}0\,\text{Hz}$ in un campo magnetico uniforme di $0{,}800\,\text{T}$. Calcola (a) il flusso attraverso la spira in funzione del tempo, (b) la fem indotta nella spira, (c) la corrente indotta per una resistenza della spira di $1{,}00\,\Omega$, (d) la potenza fornita alla spira e (e) la coppia che deve essere esercitata per ruotare la spira.

### Soluzione

La spira ha area $A = (0{,}100)^2 = 1{,}00\times 10^{-2}\,\text{m}^2$ e ruota con frequenza angolare $\omega = 2\pi f = 377\,\text{rad/s}$.

- **(a) Flusso.** L'angolo tra il campo e la normale varia come $\omega t$:

$$\Phi_B = BA\cos\omega t = (0{,}800)(1{,}00\times 10^{-2})\cos(377t) = (8{,}00\times 10^{-3}\,\text{Wb})\cos(377t)$$

- **(b) Fem indotta** ($N = 1$):

$$\varepsilon = -N\frac{d\Phi_B}{dt} = BA\omega\sin(\omega t) = (3{,}02\,\text{V})\sin(377t)$$

- **(c) Corrente** nel circuito di resistenza $R = 1{,}00\,\Omega$:

$$I = \frac{\varepsilon}{R} = (3{,}02\,\text{A})\sin(377t)$$

- **(d) Potenza** dissipata:

$$P = I^2 R = (9{,}10\,\text{W})\sin^2(377t)$$

- **(e) Coppia** necessaria: $\tau = P/\omega$:

$$\tau = \frac{P}{\omega} = (2{,}42\times 10^{-2}\,\text{N·m})\sin^2(377t)$$

**Errore comune:** la fem è in *quadratura* con il flusso: quando il flusso è massimo ($\cos\omega t = 1$) la fem è nulla, perché è la derivata del flusso a generare la fem.

### Risultato

$$\boxed{\Phi_B = (8{,}00\times 10^{-3}\,\text{Wb})\cos(377t),\quad \varepsilon = (3{,}02\,\text{V})\sin(377t),\quad I = (3{,}02\,\text{A})\sin(377t)}$$

$$\boxed{P = (9{,}10\,\text{W})\sin^2(377t),\qquad \tau = (2{,}42\times 10^{-2}\,\text{N·m})\sin^2(377t)}$$

---

## Esercizio 7 — Inversione del campo attraverso una bobina (Cap. 30)

### Testo

Le estremità del filo di una bobina (200 spire, area $100\,\text{cm}^2$) sono collegate attraverso un resistore da $5{,}00\,\Omega$ a formare un circuito chiuso. Inizialmente un campo magnetico uniforme di $1{,}10\,\text{T}$ punta perpendicolarmente verso l'alto attraverso il piano della bobina. La direzione del campo si inverte, così che il campo finale ha intensità $1{,}10\,\text{T}$ e punta verso il basso. Se il tempo richiesto per l'inversione è $0{,}100\,\text{s}$, qual è la corrente media nella bobina durante quell'intervallo?

### Soluzione

La variazione di flusso è $\Delta\Phi_B = N\,A\,(B_{\text{fin}} - B_{\text{in}})$; passando da $+1{,}10\,\text{T}$ a $-1{,}10\,\text{T}$ la variazione di campo è $-2{,}20\,\text{T}$. La fem media è:

$$|\varepsilon| = \frac{|\Delta\Phi_B|}{\Delta t} = \frac{(200)(1{,}00\times 10^{-2})(2{,}20)}{0{,}100} = 44{,}0\,\text{V}$$

La corrente media è quindi:

$$I_{\text{med}} = \frac{|\varepsilon|}{R} = \frac{44{,}0}{5{,}00} = 8{,}80\,\text{A}$$

**Errore comune:** l'inversione del campo corrisponde a una variazione $\Delta B = 2{,}20\,\text{T}$ (da $+1{,}10$ a $-1{,}10$), non $1{,}10\,\text{T}$: il campo *cambia segno*.

### Risultato

$$\boxed{I_{\text{med}} = 8{,}80\,\text{A}}$$

---

## Esercizio 8 — Pickup di chitarra elettrica (Cap. 30)

### Testo

La corda d'acciaio di una chitarra vibra. La componente del campo magnetico perpendicolare all'area di una bobina di pickup vicina è data da $B = 50{,}0 + 3{,}20\sin(1046\pi t)$, dove $B$ è in millitesla e $t$ in secondi. La bobina del pickup ha 30 spire e raggio $2{,}70\,\text{mm}$. Determina la fem indotta nella bobina in funzione del tempo.

### Soluzione

Il campo ha una parte costante ($50{,}0\,\text{mT}$, che non contribuisce alla fem) e una parte oscillante. L'area della bobina è $A = \pi(2{,}70\times 10^{-3})^2 = 2{,}29\times 10^{-5}\,\text{m}^2$. Dalla legge di Faraday:

$$\varepsilon = -N\frac{d\Phi_B}{dt} = -N A \frac{dB}{dt}$$

con $dB/dt = 3{,}20\times 10^{-3}\,(1046\pi)\cos(1046\pi t)$:

$$\varepsilon = -(30)(2{,}29\times 10^{-5})(3{,}20\times 10^{-3})(1046\pi)\cos(1046\pi t) = -(7{,}22\times 10^{-3}\,\text{V})\cos(1046\pi t)$$

$$\varepsilon = -(7{,}22\,\text{mV})\cos(1046\pi t)$$

**Errore comune:** la componente costante del campo ($50{,}0\,\text{mT}$) non produce fem: solo la variazione temporale del campo induce la corrente, e la derivata della sinusoide è una cosinusoide.

### Risultato

$$\boxed{\varepsilon = -(7{,}22\,\text{mV})\cos(1046\pi t)}$$

---

*Serway–Jewett, *Fisica per Scienze ed Ingegneria*, Vol. II — Problemi svolti: Cap. 30 (P30.1, P30.4, P30.10, P30.15, P30.17, P30.25, P30.31, P30.33).*
