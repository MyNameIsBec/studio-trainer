# eventi complementari, distribuzione completa in un vettore, valori arrotondati
corrette <- c(0.65 * 0.96, 0.35 * 0.90)
prob_errore <- 1 - sum(corrette)
prob_computer_se_corretta <- round(corrette[1] / sum(corrette), 3)
distribuzione <- "Binomiale(n = 12, p = 0.061)"
px <- setNames(dbinom(0:12, 12, prob_errore), 0:12)
barplot(px)
prob_due <- round(px["2"], 4)
prob_al_massimo_una <- 1 - sum(px[as.character(2:12)])
