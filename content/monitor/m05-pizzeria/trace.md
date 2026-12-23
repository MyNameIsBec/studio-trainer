# Pizzeria

*Esercizi - Monitor, §5 (traccia riscritta).*

Una pizzeria ha delle **postazioni** di preparazione, dei **forni** e **due operatori**. Nelle note sono 5 postazioni e 3 forni; qui i valori arrivano dal costruttore. Ogni pizza attraversa queste fasi:

1. il cliente la **ordina**;
2. l'operatore 1 prende un ordine, attende una postazione libera e **stende** la pizza lì;
3. l'operatore 2 la **condisce**, sempre nella stessa postazione;
4. l'operatore 2 attende un forno libero e la **inforna**: solo ora la postazione si libera;
5. l'operatore 2 la **sforna**: il forno si libera;
6. il cliente, che attendeva, **ritira la propria pizza**.

L'operatore 1 ripete `stendi`. L'operatore 2 ripete `condisci` → `inforna` → `sforna`, e può tenere più pizze in forno prima di sfornarle.

Completa la classe `Pizzeria`. I thread li crea il correttore: non servono né `main` né altre classi `Thread`.

## Firme

- `Pizzeria(int forni, int postazioni)` — attenzione all'ordine: prima i forni.
- `void ordina(int id)` — registra l'ordine; non attende.
- `void ritira(int id) throws InterruptedException` — attende che la pizza `id` sia sfornata.
- `int stendi() throws InterruptedException` — attende un ordine e una postazione; restituisce l'id della pizza stesa.
- `int condisci() throws InterruptedException` — attende una pizza stesa; restituisce il suo id.
- `void inforna(int id) throws InterruptedException` — attende un forno, poi libera la postazione.
- `void sforna(int id)` — libera il forno e rende la pizza ritirabile.

L'`id` identifica una pizza: è un intero **maggiore di 0**, diverso per ogni pizza. Un cliente può ordinarne più d'una.

## Regole verificate

- Per ogni pizza le fasi avvengono nell'ordine indicato: chi non ha ancora una pizza da lavorare attende.
- Postazioni occupate (da `STESA` a `INFORNATA`) mai più di `postazioni`; forni occupati (da `INFORNATA` a `SFORNATA`) mai più di `forni`.
- Due pizze non stanno mai nella stessa postazione o nello stesso forno.
- La postazione torna libera appena la pizza è in forno.
- Ogni cliente ritira solo la propria pizza, dopo che è stata sfornata.
- Chi attende riparte appena può: l'operatore 1 quando c'è un ordine e una postazione, l'operatore 2 quando c'è una pizza stesa o un forno, il cliente quando la sua pizza è sfornata.
- Non verificato: l'ordine tra pizze diverse (il FIFO è la scelta naturale).

## Eventi

Le chiamate a `Traccia.evento` sono già nello scheletro, dentro i metodi `synchronized`. Non rimuoverle e non spostarle: la correzione ricostruisce lo stato solo da lì.

| Evento | Quando |
|---|---|
| `ORDINE id` | quando l'ordine è registrato |
| `STESA id p` | quando la pizza occupa la postazione `p` (numerate da 0) |
| `CONDITA id p` | quando è condita, nella stessa postazione `p` |
| `INFORNATA id f` | quando entra nel forno `f` (numerati da 0) e lascia la postazione |
| `SFORNATA id f` | quando esce dal forno `f` |
| `RITIRATA id` | quando il cliente la ritira |

## Come viene corretto

1. **Stress:** 22 clienti con 3 pizze ciascuno e i 2 operatori, 3 forni e 5 postazioni, pause casuali, per 5 volte.
2. **Scenari:** due clienti con una sola pizza pronta; una sola postazione, contesa tra due pizze; un solo forno, conteso tra due thread; in più un caso per ogni altra regola dell'elenco.

Se i thread restano fermi per 2 secondi l'esito è **deadlock**, e vedi in quali metodi sono bloccati.
