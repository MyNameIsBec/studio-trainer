# fallisce: prob_computer_se_corretta
# P(nessun errore e computer), non divisa per P(nessun errore)
p_computer <- 0.65
p_smartphone <- 1 - p_computer
err_computer <- 0.04
err_smartphone <- 0.10

# 1. Probabilità totale
prob_errore <- err_computer * p_computer + err_smartphone * p_smartphone
prob_errore

# 2. Teorema di Bayes sull'evento «nessun errore»
prob_computer_se_corretta <- (1 - err_computer) * p_computer
prob_computer_se_corretta

# 3. 12 prove indipendenti, due esiti, stessa probabilità
distribuzione <- "binomiale"
prob_due <- dbinom(2, size = 12, prob = prob_errore)
prob_al_massimo_una <- pbinom(1, size = 12, prob = prob_errore)
c(prob_due, prob_al_massimo_una)
12 * prob_errore # numero medio di consegne con errore
