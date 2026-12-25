# eventi complementari; nessun messaggio in mezz'ora = la prima attesa supera mezz'ora
p_non_annullata <- 0.7 * 0.92 + 0.3 * 0.97
prob_annullata <- 1 - p_non_annullata
prob_gruppo_se_non_annullata <- round(1 - 0.7 * 0.92 / p_non_annullata, 4)
distribuzione <- "Distribuzione poissoniana"
prob_nessuno_mezzora <- pexp(0.5, rate = 4, lower.tail = FALSE)
prob_almeno_3 <- round(ppois(2, 4, lower.tail = FALSE), 3)
