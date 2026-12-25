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

Il seme 0 è la situazione della nota o dell'appello, scritto in `source`. Un altro seme fino a 999.999 va su una delle altre 59 varianti, distribuite in modo uniforme (`variantIndex`). «Nuovi dati» non ridà la variante appena vista. Le prime varianti dopo la zero vengono da altri appelli del 2026 e lo dicono in fondo alla traccia.

`test-proporzione`: il campione del seme 0 è quello del 25 giugno (18 su 100), ma il valore 0,12 da verificare è aggiunto qui, perché nessun appello del 2026 chiede questo test. La formula è nella nota, §31.

## Tolleranze

`tol` nel JSON è **assoluta**; `lib.ts` la converte in quella relativa del motore. Oltre alla tolleranza il motore accetta sempre il valore esatto arrotondato a tre o più cifre significative.

| Grandezza | Tolleranza assoluta | Perché |
|---|---|---|
| probabilità | 0,0005 + 1% del valore (1,5% per Binomiale e Poisson) | vedi sotto |
| quantile della normale | 0,007 | le tavole danno 1,64 o 1,65 per 1,645, e 2,57 o 2,58 per 2,576 |
| quantile della t | 0,0055 | due o tre decimali; resta distinto da quello con un grado di libertà in più |
| quantile del chi-quadrato | 0,005 + 0,2% | due decimali |
| errore standard | 1% (1,25% se s è stimata) | radice e divisione con tre cifre |
| margine d'errore | 2% | prodotto di due valori arrotondati |
| estremi di un intervallo per la media | 2% **del margine**, più mezza unità dell'ultimo decimale chiesto, più l'arrotondamento di x̄ a quattro cifre | il 2% dell'estremo sarebbe più largo di tutto l'intervallo |
| statistica del test | 0,005 + 1,2%, più l'effetto di x̄ a quattro cifre | due decimali |
| estremi per varianza, per deviazione standard | 2%, 1,5% | |
| numerosità, decisione | nessuna | sono interi |

**Probabilità e p-value piccoli.** Una tolleranza solo relativa boccerebbe chi scrive 0,002 per 0,0016: ha usato i tre decimali che la traccia chiede. Per questo c'è una parte fissa di 0,0005, mezza unità del terzo decimale. Una parte fissa più grande accetterebbe errori veri: 0,0016 e 0,0003 (P(X > k) al posto di P(X ≥ k)) devono restare diversi. Il p-value accetta anche ciò che si ottiene partendo da una statistica accettata, per esempio con due decimali come sulle tavole. I dati sono scelti con p ≥ 0,004 e lontano da α: nessun arrotondamento ammesso può cambiare la decisione.

**Le risposte valide.** Il generatore scarta i dati per cui un conto lecito esce dal 95% della tolleranza, o per cui un errore tipico cade a meno di 2,5 tolleranze (2 per le situazioni originali). Il test `server/test/calc/statistica.test.ts` rifà tutto da capo con formule e distribuzioni scritte in TypeScript (`statistica-conti.ts`): prima senza arrotondare, e i valori devono coincidere con quelli di R; poi con ogni combinazione di arrotondamenti a tre o quattro cifre, su tutte le varianti. Con `SO_RAPPORTO=/percorso/file.json` scrive quante risposte ha provato e quante ne sono state bocciate.

Con quattro cifre nei passaggi, come chiede la traccia, nessuna risposta è bocciata. Con tre cifre restano tre situazioni originali, che non si possono scartare (71 risposte su 45.310); il test le elenca in `TOO_ROUNDED` e non ne ammette altre:

- `intervallo-media-sigma-ignota`, semi 0 e 1 (25 giugno e 22 gennaio): la media 40,44 ridotta a 40,4, o 36,82 a 36,8, sposta troppo gli estremi. Una tolleranza più larga accetterebbe il quantile z al posto di t;
- `numerosita-campione`, seme 0: 15,68 ridotto a 15,7 dà 247 al posto di 246. La traccia avverte che con meno cifre n può cambiare; chi scrive 247 legge il motivo.

La media **scritta** nella traccia dei test (per esempio 40,4417) è un dato: ridurla a tre cifre non è un arrotondamento ammesso, e il test non lo prova.

## Errori tipici

- `errori` nello script dà il valore a cui porta l'errore; il messaggio sta in `errors` del campo, con lo stesso nome. Se manca, l'esercizio non si carica e il test lo dice.
- Un errore che per certi dati cade vicino al valore giusto va in `vicini`: se dista meno di due tolleranze la risposta è accettata, con un avviso.
- Un messaggio dev'essere vero per tutte le varianti.

## Testi

- La **scelta** (`law`) è una per esercizio, uguale in tutte le varianti: per questo test z e test t sono due esercizi. Il titolo non la deve rivelare.
- `study`: solo le sezioni necessarie. L'esercizio è pronto quando si è arrivati all'ultima, quindi una sezione di riepilogo in fondo alla nota lo rimanderebbe a fine capitolo.
- Righe di R: `['codice', 'parte']`; il valore accanto lo aggiunge `lib.ts`. Il test le esegue tutte.
- Quello che cambia il risultato va fissato nella traccia: correzione di continuità, segno della statistica, valore critico in valore assoluto, che cosa si intende per ampiezza.
