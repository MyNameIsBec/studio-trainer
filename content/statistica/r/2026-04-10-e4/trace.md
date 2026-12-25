Un'azienda produce schede di memoria e misura la capacità reale su un campione casuale di 12 schede, ottenendo i seguenti valori (in GB):

63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4

Si assuma che la capacità segua una distribuzione normale $X \sim N(\mu,\sigma^2)$.

A ogni richiesta sono indicati, dopo la freccia, i nomi degli **oggetti da creare**: la correzione guarda il loro valore, non come lo hai calcolato.

1. Supponendo **ignota la varianza** della popolazione, si vuole verificare se la capacità media effettiva delle schede sia inferiore a quanto dichiarato dall'azienda. Il testo d'esame non riporta il valore dichiarato: qui si assume che sia **64 GB**; all'esame, se manca un dato, dichiara tu quale valore assumi e perché.
   - Formulare il sistema di ipotesi appropriato e individuare il test statistico da utilizzare, in un commento;
   - eseguire il test al livello $\alpha = 0.05$ → `statistica`, il valore della statistica test; `p_value`; `decisione`, `"rifiuto"` se si rifiuta $H_0$ o `"non rifiuto"` altrimenti; e trarre le opportune conclusioni.
2. Costruire un intervallo di confidenza al 95% per la media $\mu$ supponendo **nota** la varianza della popolazione e pari a $\sigma^2 = 0.25$ → `ic_media`.

   Commentare, **senza effettuare calcoli**, cosa cambierebbe (in termini di distribuzione utilizzata e ampiezza dell'intervallo) nel caso in cui la varianza fosse ignota, spiegandone il motivo.
3. Supponendo **ignota** la varianza della popolazione, costruire un intervallo di confidenza al 95% per la varianza $\sigma^2$ → `ic_varianza`, e per la deviazione standard $\sigma$ → `ic_dev_std`.

**Regole di correzione**

- Ogni intervallo è un vettore di due valori, estremo inferiore e superiore in quest'ordine, e lascia il 2,5% di probabilità in ciascuna coda.
- La statistica test è negativa quando la media campionaria è minore del valore dichiarato.
- Meglio non arrotondare, soprattutto nei passaggi intermedi; se arrotondi un risultato, tieni almeno 3 cifre significative (in un vettore o in una tabella con gli stessi decimali, almeno 3 nel valore maggiore). Un valore diverso da zero può diventare 0 solo se tieni almeno 3 decimali.
- Tutti i risultati vanno commentati: scrivi i commenti nel codice con `#` e poi confrontali con il commento modello.
