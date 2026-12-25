# Errata di Fisica II: discrepanze rispetto alle note del vault

Ogni valore è stato ricalcolato con le costanti delle note. Negli **Errori** la nota è sbagliata: l'app usa il valore ricalcolato. Nelle **Precisazioni** ciò che la nota scrive è giusto, ma solo sotto una condizione che non dice, o incompleto.

Le lezioni mostrano una versione breve di queste voci, in `errata.json`: chi ne aggiunge, toglie o rinomina una qui lo fa anche lì (un test confronta i due elenchi). Una voce sparisce dalla lezione quando nella nota non resta nessuna delle sue citazioni fra «»; il test sulle citazioni allora avverte, senza fallire.

# Errori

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

## Esercizi - Magnetismo - Forze e Moto di Cariche § Esercizio 1 (`angolo-velocita-campo`)
- **Nella nota:** l'angolo fra velocità e campo è $48{,}9^\circ$, come unica risposta.
- **Corretto:** $48{,}9^\circ$ **oppure** $131^\circ$. L'app chiede l'angolo acuto.
- **Motivo:** il modulo della forza dà solo $\sin\theta = 0{,}754$, e $\theta$ e $180^\circ-\theta$ hanno lo stesso seno.

## 05 - Magnetismo - Forze e Moto di Cariche § 3, «Regola pratica (mano destra)»
- **Nella nota:** «con $\vec{B}$ entrante nel palmo, le dita lungo $\vec{i}$, il pollice indica $\vec{F}$», con la mano destra.
- **Corretto:** così si trova il verso **opposto**. Con la mano destra il campo deve **uscire** dal palmo; con il campo che entra nel palmo la regola vale per la mano sinistra. In alternativa, sempre con la destra: le dita ruotano da $\vec{i}$ a $\vec{B}$ e il pollice indica $\vec{F}$.
- **Motivo:** $\vec{F} = i\,\vec{l}\times\vec{B}$. Mano destra con il palmo in su e le dita in avanti: il pollice punta a destra. Se il campo entra nel palmo è diretto in basso, e avanti × basso = sinistra. L'esercizio 6 (corrente a sud, campo a est, forza in alto) è giusto e segue la regola corretta.

## 05 - Magnetismo - Forze e Moto di Cariche § 2, «Bottiglia magnetica e fasce di Van Allen»
- **Nella nota:** «le particelle vengono riflesse verso le regioni a campo più intenso».
- **Corretto:** sono riflesse **dalle** regioni a campo più intenso, verso quelle a campo più debole.
- **Motivo:** dove le linee convergono la forza ha una componente che spinge verso il campo più debole. Per questo $v_{\parallel}$ si riduce avvicinandosi alle estremità, come dice la stessa nota, fino a invertirsi.

## 04 - Corrente Elettrica e Circuiti RC § 4, «Strumenti di misura», errore comune
- **Nella nota:** «un amperometro in parallelo (o un voltmetro in serie) altera il circuito e brucia lo strumento».
- **Corretto:** rischia di bruciarsi solo l'amperometro in parallelo. Un voltmetro in serie altera il circuito ma non si danneggia.
- **Motivo:** l'amperometro ha resistenza quasi nulla, quindi in parallelo è percorso da una corrente enorme. Il voltmetro ha resistenza grandissima: in serie riduce la corrente quasi a zero.

## Guida agli Archetipi di Esercizio § Formulario, 4. Corrente e circuiti, «Scarica»
- **Nella nota:** alla scarica è attribuita $V_C(t) = \varepsilon(1-e^{-t/\tau})$.
- **Corretto:** durante la scarica $V_C(t) = V_0e^{-t/\tau}$, come scrive l'archetipo 3 della stessa guida. L'espressione con $1-e^{-t/\tau}$ è quella della carica.
- **Motivo:** il condensatore che si scarica parte da $V_0$ e tende a zero; l'altra formula parte da zero e cresce.

## Esercizi - Induzione e Equazioni di Maxwell § Esercizio 3 (`fem-ali-aereo`), punto (b)
- **Nella nota:** «gli elettroni (negativi) si accumulano all'estremità ovest, lasciando l'estremità **est** a potenziale più alto»; anche il risultato in fondo dice est.
- **Corretto:** è a potenziale più alto l'estremità **ovest** (la sinistra, per il pilota): $V_{\mathrm{ovest}} - V_{\mathrm{est}} = +1{,}18\,\text{mV}$.
- **Motivo:** con $\vec v$ verso nord e $\vec B$ verso il basso, $\vec v\times\vec B$ punta a ovest, come scrive la nota. Le cariche positive sono spinte a ovest e gli elettroni, negativi, a **est**: l'ovest resta positivo.

## Esercizi - Induzione e Equazioni di Maxwell § Esercizio 3 (`fem-ali-aereo`), punto (c)
- **Nella nota:** con il volo verso est «la forza ora è verticale, quindi la differenza di potenziale si sviluppa tra **alto e basso** dell'aereo».
- **Corretto:** la forza è ancora orizzontale e diretta lungo le ali: $\vec v\times\vec B$ punta a **nord**. La differenza di potenziale resta fra le estremità alari, ancora di $1{,}18\,\text{mV}$, con l'estremità nord (di nuovo la sinistra) a potenziale più alto.
- **Motivo:** $\vec v\times\vec B$ è perpendicolare a $\vec B$, che qui è verticale: la forza non può essere verticale. Virando, le ali girano insieme alla velocità.

## 02 - Elettrostatica - Campo e Potenziale § 6, energia dell'atomo di idrogeno
- **Nella nota:** «l'energia totale del sistema: $U = -\frac{1}{4\pi\varepsilon_0}\frac{e^2}{r}$».
- **Corretto:** quella è la sola energia **potenziale**. L'energia totale, cinetica più potenziale, è la metà: $E = -\frac{1}{2}\frac{1}{4\pi\varepsilon_0}\frac{e^2}{r}$.
- **Motivo:** dalla prima formula della sezione, $m_ev^2 = \frac{1}{4\pi\varepsilon_0}\frac{e^2}{r}$, quindi $K = \frac{1}{2}m_ev^2 = -U/2$ e $K + U = U/2$. Il segno negativo, cioè il sistema legato, resta giusto.

## 03 - Gauss, Condensatori e Dielettrici § 3, «Teorema di Coulomb», origine del fattore 2
- **Nella nota:** il campo fuori da un conduttore è il doppio di quello di un piano isolato perché «le due facce contribuiscono».
- **Corretto:** per un conduttore qualsiasi il fattore 2 viene dal campo **nullo all'interno**: tutto il flusso esce da una sola base della scatola a pillola. La spiegazione della nota vale solo per una lastra conduttrice con la stessa $\sigma$ su entrambe le facce.
- **Motivo:** la carica racchiusa è $\sigma A$ in entrambi i casi. Piano: $2EA = \sigma A/\varepsilon_0$. Conduttore: $EA = \sigma A/\varepsilon_0$.

## 07 - Induzione e Equazioni di Maxwell § 3, «Risultato chiave»
- **Nella nota:** «la fem indotta è la circuitazione del campo elettrico indotto; un campo elettrico che varia nel tempo (o un moto) "sposta" le cariche nel circuito». La prima parte, sulla circuitazione, è giusta; l'errore è nella seconda.
- **Corretto:** è un campo **magnetico** che varia nel tempo a generare il campo elettrico indotto, e questo sposta le cariche. Nel caso del moto le sposta la forza magnetica.
- **Motivo:** la legge di Faraday lega la circuitazione di $\vec E$ a $d\Phi_B/dt$. Un campo elettrico variabile genera invece campo magnetico (Ampère-Maxwell).

## 07 - Induzione e Equazioni di Maxwell § 3, titolo dell'esempio «spira che si muove in campo uniforme»
- **Nella nota:** l'esempio con $\mathcal{E} = Blv$ è intitolato a una **spira** che si muove in un campo uniforme.
- **Corretto:** $Blv$ è la fem di una **barretta**, come dice il testo dell'esempio, o di un circuito con un solo lato mobile. In una spira rigida che trasla restando tutta nel campo uniforme la fem totale è nulla.
- **Motivo:** il flusso attraverso la spira non cambia; le fem dei due lati opposti sono uguali e si annullano nel giro.

## 08 - Induttanza e Onde Elettromagnetiche § 1 e § 2, segno di $\mathcal{E}_L$
- **Nella nota:** prima $\mathcal{E}_L = -L\,di/dt$, poi «la relazione $\mathcal{E}_L = L\,di/dt$»; l'equazione del circuito RL, $\mathcal{E} = iR + \mathcal{E}_L$, usa la seconda. Al § 2, dopo l'esclusione della batteria, scrive poi che la f.e.m. autoindotta «a $t = 0^+$ vale $-\mathcal{E}$».
- **Corretto:** la fem autoindotta è $\mathcal{E}_L = -L\,di/dt$. Quella con il segno più è la **tensione** ai capi dell'induttore con la convenzione degli utilizzatori, $\Delta V_L = L\,di/dt$, ed è lei che va nell'equazione: $\mathcal{E} = iR + \Delta V_L$. Anche il valore $-\mathcal{E}$ a $t = 0^+$ è quello di $\Delta V_L$: la f.e.m. $-L\,di/dt$ vale $+\mathcal{E}$, perché la corrente diminuisce ($di/dt = -\mathcal{E}/L$) e la f.e.m. la sostiene.
- **Motivo:** le due grandezze sono opposte e lo stesso simbolo non può valere per entrambe. I risultati della nota per $i(t)$ e $\Delta V_L(t)$ sono giusti.

# Precisazioni

## 01 - Richiami di Meccanica e Oscillazioni § 4, «Velocità limite»
- **Nella nota:** da $m\,dv/dt = F_0 - bv$ segue $v(t) = v_L(1 - e^{-t/\tau})$, senza condizioni.
- **Corretto:** vale solo se il corpo parte da **fermo**, $v(0) = 0$. In generale $v(t) = v_L + (v_0 - v_L)e^{-t/\tau}$.
- **Motivo:** l'equazione è del primo ordine e la soluzione dipende dalla velocità iniziale: con $v_0 > v_L$ il corpo rallenta fino a $v_L$.

## 03 - Gauss, Condensatori e Dielettrici § 4, punto 2 dell'elenco
- **Nella nota:** «ogni carica in eccesso sta sulla superficie **esterna**», senza condizioni.
- **Corretto:** vale se nelle cavità non ci sono cariche. Con una carica $Q$ nella cavità, sulla superficie interna c'è $-Q$, come scrive la stessa nota poco sotto. Lì $+Q$ sulla superficie esterna presuppone un conduttore neutro e isolato; se è a terra, e non ci sono altre cariche vicine, la superficie esterna è scarica.
- **Motivo:** il campo nel materiale è nullo, quindi per Gauss la carica della parete interna è $-Q$; quella esterna dipende dalla carica totale del conduttore o dal suo potenziale.

## 04 - Corrente Elettrica e Circuiti RC § 7, errore comune
- **Nella nota:** «in $t = 0^+$ il condensatore si comporta come un cortocircuito ($V = 0$)», senza condizioni.
- **Corretto:** vale solo se il condensatore è inizialmente **scarico**. Se ha già una tensione $V_0$, in $t = 0^+$ si comporta come un generatore di tensione $V_0$.
- **Motivo:** la tensione sul condensatore non salta, come dice la stessa frase: in $0^+$ è quella che c'era in $0^-$.

## 05 - Magnetismo - Forze e Moto di Cariche § 2, «Spettrometro di massa di Dempster»
- **Nella nota:** lo ione è accelerato da una ddp nota e la massa si ricava da $m = qBr/v$; il raggio $r = mv/(qB)$ «dipende da $m/q$».
- **Corretto:** la formula è giusta ma non basta, perché $v$ non è nota e dipende anch'essa dalla massa. Con la ddp $\Delta V$: $r = \frac{1}{B}\sqrt{\frac{2m\Delta V}{q}}$ e $m = \frac{qB^2r^2}{2\Delta V}$. A parità di ddp il raggio va come $\sqrt{m/q}$, non come $m/q$.
- **Motivo:** $q\Delta V = \frac{1}{2}mv^2$ dà $v = \sqrt{2q\Delta V/m}$, da sostituire in $r$.

## 08 - Induttanza e Onde Elettromagnetiche § 2, «forza controelettromotrice»
- **Nella nota:** l'induttore produce una fem «che tende a ridurre la corrente che lo alimenta». La frase prosegue correttamente: «si oppone alle variazioni della corrente».
- **Corretto:** vale solo mentre la corrente **cresce**. Se la corrente diminuisce, la fem autoindotta tende a sostenerla, come scrive il § 1 della stessa nota.
- **Motivo:** per la legge di Lenz la fem si oppone alla variazione della corrente, non alla corrente.
