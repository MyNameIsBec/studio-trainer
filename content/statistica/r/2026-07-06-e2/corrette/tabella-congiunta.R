# tabella delle probabilità congiunte, formula della binomiale, percentuali
congiunta <- outer(c(computer = 0.65, smartphone = 0.35), c(errore = 1, corretta = 1)) * rbind(c(0.04, 0.96), c(0.10, 0.90))
prob_errore <- sum(congiunta[, "errore"])
prob_computer_se_corretta <- 100 * congiunta["computer", "corretta"] / sum(congiunta[, "corretta"])
distribuzione <- "Binomiale"
p <- prob_errore
prob_due <- choose(12, 2) * p^2 * (1 - p)^10
prob_al_massimo_una <- (1 - p)^12 + 12 * p * (1 - p)^11
