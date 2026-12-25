# fallisce: distribuzione, prob_due, prob_al_massimo_una
# Poisson con la stessa media: le prove sono solo 12, è un'approssimazione
p_computer <- 0.65
p_smartphone <- 1 - p_computer
err_computer <- 0.04
err_smartphone <- 0.10

# 1. Probabilità totale
prob_errore <- err_computer * p_computer + err_smartphone * p_smartphone
prob_errore

# 2. Teorema di Bayes sull'evento «nessun errore»
prob_computer_se_corretta <- (1 - err_computer) * p_computer / (1 - prob_errore)
prob_computer_se_corretta

# 3. 12 prove indipendenti, due esiti, stessa probabilità
distribuzione <- "Poisson"
prob_due <- dpois(2, 12 * prob_errore)
prob_al_massimo_una <- ppois(1, 12 * prob_errore)
c(prob_due, prob_al_massimo_una)
12 * prob_errore # numero medio di consegne con errore
