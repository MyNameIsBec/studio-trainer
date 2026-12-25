# distribuzione in un data.frame, funzione di ripartizione, tabella congiunta dei due intervalli
k <- 0.3
d <- data.frame(x = 0:4, p = c(0.10, 0.25, k, 0.20, 0.15))
Fx <- setNames(cumsum(d$p), d$x)
prob_almeno_2 <- 1 - Fx["1"]
prob_da_1_a_3 <- Fx["3"] - Fx["0"]
valore_atteso <- weighted.mean(d$x, d$p)
varianza <- weighted.mean((d$x - valore_atteso)^2, d$p)
deviazione <- sqrt(varianza)
congiunta <- outer(d$p, d$p)
prob_nessuna_in_due <- congiunta[1, 1]
plot(d$x, d$p, type = "h")
