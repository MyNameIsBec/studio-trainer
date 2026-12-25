# fallisce: varianza, deviazione, prob_nessuna_in_due
# E(X²) senza togliere il quadrato della media; probabilità sommate invece che moltiplicate
x <- 0:4

# 1. Le probabilità devono sommare a 1
k <- 1 - (0.10 + 0.25 + 0.20 + 0.15)
k
p <- c(0.10, 0.25, k, 0.20, 0.15)
sum(p)

# 2. Probabilità e valore atteso
prob_almeno_2 <- sum(p[x >= 2])
prob_da_1_a_3 <- sum(p[x >= 1 & x <= 3])
valore_atteso <- sum(x * p)
c(prob_almeno_2, prob_da_1_a_3, valore_atteso)

# 3. Varianza e deviazione standard
varianza <- sum(x^2 * p)
deviazione <- sqrt(varianza)
c(varianza, deviazione)

# 4. Intervalli indipendenti: le probabilità si moltiplicano
prob_nessuna_in_due <- p[x == 0] * 2
prob_nessuna_in_due
