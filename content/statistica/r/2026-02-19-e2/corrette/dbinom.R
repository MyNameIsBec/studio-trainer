# somma delle probabilità, tabella doppia
tab <- rbind(premium = 0.4 * c(film = 0.85, nessuno = 0.15), base = 0.6 * c(0.5, 0.5))
p_film <- colSums(tab)[1]
p_nopremium_dato_nofilm <- tab["base", 2] / colSums(tab)[2]
p_almeno15 <- sum(dbinom(15:20, 20, 0.4))
