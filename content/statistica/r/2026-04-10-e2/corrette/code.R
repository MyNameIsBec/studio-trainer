# somma di dpois sulla coda, nome con il parametro
p_supera <- 1 - (0.6 * 0.25 + 0.4 * 0.65)
p_nonsegue_dato_nonsupera <- 0.4 * 0.65 / (0.6 * 0.25 + 0.4 * 0.65)
distribuzione <- "Poisson con lambda = 3"
p_almeno4 <- sum(dpois(4:200, 3))
