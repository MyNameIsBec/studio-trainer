Si consideri il dataset `CO2`. Si vuole studiare la variabile `uptake` in funzione dei due fattori `Type` e `Treatment`.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Calcolare le medie di `uptake` per ciascun livello dei due fattori → `medie_type`, `medie_treatment`, e per ciascuna combinazione dei fattori → `medie_combinazioni`, con `Type` sulle righe e `Treatment` sulle colonne.
2. Rappresentare graficamente le distribuzioni di `uptake` condizionate ai due fattori mediante un grafico appropriato.
3. Eseguire un'analisi della varianza (ANOVA) a due vie, in un solo modello con i due effetti principali e l'interazione → `tab_anova`, la tabella che ne dà R, per verificare al livello 0,05:
   - l'effetto principale della variabile `Type`;
   - l'effetto principale della variabile `Treatment`;
   - l'eventuale presenza di interazione tra i due fattori.

   Le tre decisioni, in quest'ordine → `decisioni`, un vettore di tre parole: `"rifiuto"` se si rifiuta l'ipotesi che l'effetto sia nullo, `"non rifiuto"` altrimenti.
4. Qualora appropriato, applicare il test di Tukey HSD per i confronti multipli, identificando quali gruppi o combinazioni differiscono in modo significativo. Si correggono i confronti tra le quattro combinazioni, nello stesso modello del punto 3 (con l'interazione, qualunque sia l'esito del suo test): `p_tukey`, i p-value corretti delle 6 coppie, con i nomi delle coppie, e `coppie`, i nomi delle coppie che differiscono in modo significativo al livello 0,05, scritti come `"Quebec:chilled-Quebec:nonchilled"`.

**Regole di correzione**

- Serve almeno un grafico.
- In `coppie` l'ordine non conta, e una coppia scritta al contrario vale lo stesso.
- Meglio non arrotondare, nemmeno i passaggi intermedi; se lo fai, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Negli altri vettori e tabelle i nomi non sono obbligatori, ma senza nomi conta l'ordine: `Quebec`, `Mississippi`; `nonchilled`, `chilled`.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
