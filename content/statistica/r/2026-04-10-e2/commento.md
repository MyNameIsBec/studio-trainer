**1.** Chi segue e chi non segue formano una partizione, quindi per la probabilità totale
P(B) = 0,75 · 0,60 + 0,35 · 0,40 = 0,45 + 0,14 = **0,59**.
Il 59% degli studenti supera l'esame al primo appello.

**2.** Si applica Bayes ai complementari: P(B′ | A′) = 1 − 0,35 = 0,65 e P(B′) = 1 − 0,59 = 0,41. Quindi
P(A′ | B′) = 0,65 · 0,40 / 0,41 = 0,26 / 0,41 = **0,634**.
Fra chi non ha superato l'esame, il 63,4% non seguiva regolarmente, mentre fra tutti gli studenti è il 40%. Chi non segue ha una probabilità di non superare l'esame (0,65) più che doppia di chi segue (0,25). È un'associazione: non basta a dire che seguire le lezioni sia la causa del risultato.

**3.** Si contano gli arrivi in un intervallo di tempo fissato, conoscendo solo il numero medio e senza un massimo prestabilito: la distribuzione adatta è la **Poisson con λ = 3**, supponendo che gli studenti arrivino in modo indipendente e con ritmo costante nell'ora. Allora
P(X ≥ 4) = 1 − P(X ≤ 3) = 1 − 0,647 = **0,353**.
In circa un'ora su tre si presentano almeno 4 studenti: non è affatto un evento raro, e lo sportello dovrebbe essere organizzato tenendone conto. Se gli arrivi fossero concentrati, per esempio subito prima di un esame, il modello non sarebbe più adatto.
