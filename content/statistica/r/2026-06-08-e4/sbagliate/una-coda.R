# fallisce: ic_95
# quantile al 95% e non al 97,5%: tutto il 5% in una coda
n <- 80
usano_r <- 48

# 1. Stima puntuale
stima_p <- usano_r / n
stima_p

# 2. Intervallo al 95% con l'approssimazione normale
c(n * stima_p, n * (1 - stima_p)) # entrambi almeno 5
errore_std <- sqrt(stima_p * (1 - stima_p) / n)
z <- qnorm(0.95)
ic_95 <- stima_p + c(-1, 1) * z * errore_std
ic_95

# 3. Ampiezza = 2 * z * errore standard
ampiezza <- function(n, livello) 2 * qnorm(1 - (1 - livello) / 2) * sqrt(stima_p * (1 - stima_p) / n)
ampiezza(80, 0.95)
ampiezza(320, 0.95) # n quattro volte più grande: ampiezza dimezzata
ampiezza(80, 0.99)
ampiezza_n_maggiore <- "diminuisce"
ampiezza_99 <- "aumenta"
