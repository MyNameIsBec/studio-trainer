# Gli esercizi di calcolo di Statistica

Due parti separate:

- **numeri**: `scripts/genera-calcolo-statistica.R` estrae i dati, calcola valori attesi, tolleranze ed errori tipici e li scrive in `content/statistica/calcolo/<id>.json`, 60 varianti per esercizio. I file sono nel repository: l'app non usa R;
- **testi**: qui, un `StatExercise` per esercizio (`probabilita.ts`, `distribuzioni.ts`, `medie.ts`, `proporzioni.ts`). `present` riceve i dati di una variante e dà traccia, etichette, messaggi, passaggi e righe di R. `index.ts` legge i JSON; se un file manca o non va, sparisce solo quell'esercizio e il server lo dice nel terminale.

Dopo una modifica allo script, da eseguire nella cartella del progetto:

```
Rscript scripts/genera-calcolo-statistica.R     # riscrive i JSON
npm run verify:calcolo                          # controlla che corrispondano allo script (serve R)
```

`impronte.json` ha l'md5 dello script e di ogni file: il test se ne accorge anche dove R non c'è.

## Varianti e seme

Il seme 0 è la situazione della nota o dell'appello, scritto in `source`. Un altro seme fino a 999.999 va su una delle altre 59 varianti, distribuite in modo uniforme (`variantIndex`). «Nuovi dati» scorre le varianti in ordine mescolato: si vedono tutte prima che una torni, e quando torna ha un altro seme, così il tentativo conta. L'elenco di quelle viste sta nel browser (`calc:<materia>:<id>:viste`).

Accanto a «Nuovi dati» la pagina dice da dove vengono i dati (`origin`): l'appello di `source` per il seme 0, quello di `origine` per le varianti prese da altri appelli, «Esercizio sul modello di…» per quelle estratte a caso. Ciò che l'appello non chiedeva si dichiara in `added`.

`test-proporzione`: il campione del seme 0 è quello del 25 giugno (18 su 100), ma il valore 0,12 da verificare è aggiunto qui, perché nessun appello del 2026 chiede questo test. La formula è nella nota, §31.

## Tolleranze

`tol` nel JSON è **assoluta**; `lib.ts` la converte in quella relativa del motore. Oltre alla tolleranza il motore accetta sempre il valore esatto arrotondato a tre o più cifre significative.

| Grandezza | Tolleranza assoluta | Perché |
|---|---|---|
| probabilità | 0,0005 + 1% del valore (1,5% per Poisson) | vedi sotto |
| Binomiale; P(B) in `bayes-tre-vie` | 0,0005 + 0,2% | il conto con `pbinom` è esatto, e la tolleranza deve distinguere Poisson(np) e la Normale; a tre vie, la media semplice dalla probabilità totale |
| quantile della normale | 0,007 | le tavole danno 1,64 o 1,65 per 1,645, e 2,57 o 2,58 per 2,576 |
| quantile della t | 0,0055 | due o tre decimali; resta distinto da quello con un grado di libertà in più |
| quantile del chi-quadrato | 0,005 + 0,2% | due decimali |
| errore standard | 1% (1,25% se s è stimata) | radice e divisione con tre cifre |
| margine d'errore | 2% | prodotto di due valori arrotondati |
| estremi di un intervallo per la media | 2% **del margine**, più mezza unità dell'ultimo decimale chiesto, più l'arrotondamento di x̄ a quattro cifre; 0,05 al seme 0 di `intervallo-media-sigma-ignota`, per accettare la media ridotta a 40,4 | il 2% dell'estremo sarebbe più largo di tutto l'intervallo |
| statistica del test | 0,005 + 1,2%, più l'effetto di x̄ a quattro cifre | due decimali |
| estremi per varianza, per deviazione standard | 2%, 1,5% | |
| numerosità, decisione | nessuna | sono interi |

**Probabilità e p-value piccoli.** Una tolleranza solo relativa boccerebbe chi scrive 0,002 per 0,0016: ha usato i tre decimali che la traccia chiede. Per questo c'è una parte fissa di 0,0005, mezza unità del terzo decimale. Una parte fissa più grande accetterebbe errori veri: 0,0016 e 0,0003 (P(X > k) al posto di P(X ≥ k)) devono restare diversi. Il p-value accetta anche ciò che si ottiene partendo da una statistica accettata, per esempio con due decimali come sulle tavole. I dati sono scelti con p ≥ 0,004 e lontano da α: nessun arrotondamento ammesso può cambiare la decisione.

**Le risposte valide.** Il generatore scarta i dati per cui un conto lecito esce dal 95% della tolleranza, o per cui un errore tipico cade a meno di 2,5 tolleranze (2 per le situazioni originali). Il test `server/test/calc/statistica.test.ts` rifà tutto da capo con formule e distribuzioni scritte in TypeScript (`statistica-conti.ts`): prima senza arrotondare, e i valori devono coincidere con quelli di R; poi con ogni combinazione di arrotondamenti, su tutte le varianti. Con `SO_RAPPORTO=/percorso/file.json` scrive quante risposte ha provato e quante ne sono state bocciate.

Ogni traccia chiede almeno quattro cifre nei passaggi: chi lo fa non è mai bocciato. Con tre cifre quasi tutto passa lo stesso; il test elenca in `TOO_ROUNDED` i soli casi in cui può non bastare:

- `intervallo-media-sigma-ignota`, seme 1 (22 gennaio): 36,82 ridotto a 36,8 sposta troppo gli estremi, e una tolleranza più larga accetterebbe z al posto di t. La traccia chiede due decimali per la media e il messaggio nomina la causa;
- `numerosita-campione`, seme 0: 15,68 ridotto a 15,7 dà 247 al posto di 246. Nelle altre varianti il valore grezzo dista almeno 0,1 da un intero;
- `conteggio-prove`: termini della Binomiale ridotti a tre cifre prima di sommarli.

Altri due conti a tre cifre portano fuori, e il test non li prova:

- `numerosita-campione` con z² = 3,84 al posto di 3,8415: 384 per 385 e 864 per 865, in 6 varianti (semi 4, 14, 24, 26, 34, 44). Il messaggio «per difetto» nomina anche le poche cifre;
- `conteggio-tempo`, semi 12 e 52, seconda domanda: e^(−λ) ridotto a tre cifre e poi moltiplicato per la somma, con il risultato tolto da 1.

La media **scritta** nella traccia dei test (per esempio 40,4417) è un dato: ridurla a tre cifre non è un arrotondamento ammesso, e il test non lo prova.

## Errori tipici

- `errori` nello script dà il valore a cui porta l'errore; il messaggio sta in `errors` del campo, con lo stesso nome. Se manca, l'esercizio non si carica e il test lo dice.
- Un errore che per certi dati cade vicino al valore giusto va in `vicini`: entro la tolleranza la risposta è accettata con un avviso, oltre è sbagliata e riconosciuta. Niente avviso se la risposta è il valore giusto arrotondato alle cifre scritte (almeno tre, o tre decimali); fa eccezione `media_corta` sulla media, dove l'errore è l'arrotondamento.
- `media_corta` è speciale: dove c'è, ogni errore si riconosce solo fino a metà strada da quello, così il messaggio è uno solo.
- Un messaggio dev'essere vero per tutte le varianti.

## Testi

- La **scelta** (`law`) è una per esercizio, uguale in tutte le varianti: per questo test z e test t sono due esercizi. Il titolo non la deve rivelare.
- `study`: solo le sezioni necessarie. L'esercizio è pronto quando si è arrivati all'ultima, quindi una sezione di riepilogo in fondo alla nota lo rimanderebbe a fine capitolo.
- `names`: come si può scrivere l'unità; il primo è quello della domanda e compare nei messaggi. Senza `names` il valore è un numero puro.
- I simboli dei quantili si definiscono nella domanda della scelta con `quantiles(...)`.
- `studyWarning`: un errore della nota che lo studente leggerebbe seguendo il collegamento alla teoria. `studyQuote` ripete le citazioni di `errata.json`: quando nella nota non ce n'è più nessuna, l'avviso sparisce.
- Righe di R: `['codice', 'parte']`; il valore accanto lo aggiunge `lib.ts`. Il test le esegue tutte.
- Quello che cambia il risultato va fissato nella traccia: correzione di continuità, segno della statistica, valore critico in valore assoluto, che cosa si intende per ampiezza.
