# estremi come quantili della distribuzione della media, varianza calcolata a mano
x <- c(36.5, 37.2, 36.8, 37.5, 36.9, 37.0, 36.6, 36.7, 37.1, 36.4, 36.3, 36.8)
m <- sum(x) / 12
ic_nota <- qnorm(c(0.025, 0.975), m, sqrt(2 / 12))
statistica_nota <- sqrt(12) * (m - 37) / sqrt(2)
p_nota <- pnorm(m, 37, sqrt(2 / 12))
decisione_nota <- "non rifiuto"
s2 <- (sum(x^2) - 12 * m^2) / 11
ic_ignota <- data.frame(inf = m + qt(0.025, 11) * sqrt(s2 / 12), sup = m + qt(0.975, 11) * sqrt(s2 / 12))
statistica_ignota <- (m - 37) / sqrt(s2 / 12)
p_ignota <- pt(abs(statistica_ignota), 11, lower.tail = FALSE)
decisione_ignota <- "rifiuto"
ampiezze <- c(nota = diff(ic_nota), ignota = ic_ignota$sup - ic_ignota$inf)
piu_ampio <- which.max(ampiezze)
