# fallisce: prob_annullata, prob_gruppo_se_non_annullata
# media dei due tassi senza i pesi
p_singolo <- 0.70
p_gruppo <- 1 - p_singolo
ann_singolo <- 0.08
ann_gruppo <- 0.03

# 1. Probabilità totale
prob_annullata <- (ann_singolo + ann_gruppo) / 2
prob_annullata

# 2. Teorema di Bayes sull'evento «non annullata»
prob_gruppo_se_non_annullata <- (1 - ann_gruppo) * p_gruppo / (1 - prob_annullata)
prob_gruppo_se_non_annullata

# 3. Numero di arrivi in un intervallo di tempo, con media nota
distribuzione <- "Poisson"
prob_nessuno_mezzora <- dpois(0, lambda = 4 / 2)
prob_almeno_3 <- 1 - ppois(2, lambda = 4)
c(prob_nessuno_mezzora, prob_almeno_3)
