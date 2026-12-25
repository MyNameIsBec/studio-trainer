# tabella delle probabilità congiunte, somma dei termini della Poisson, percentuali
congiunta <- rbind(singolo = 0.7 * c(si = 0.08, no = 0.92), gruppo = 0.3 * c(si = 0.03, no = 0.97))
prob_annullata <- 100 * colSums(congiunta)["si"]
prob_gruppo_se_non_annullata <- prop.table(congiunta, 2)["gruppo", "no"]
distribuzione <- "poisson"
prob_nessuno_mezzora <- exp(-2)
prob_almeno_3 <- 1 - sum(exp(-4) * 4^(0:2) / factorial(0:2))
