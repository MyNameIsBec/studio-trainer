# fallisce: ic_99_media, p_value, ic_99_p
# quantile 0,99 al posto di 0,995 e p-value a una coda
x <- c(38.4, 41.2, 39.7, 42.5, 40.1, 37.9, 43.0, 39.2, 41.8, 40.6, 38.8, 42.1)
n <- length(x)
media <- mean(x)
s <- sd(x)
errore_std <- s / sqrt(n)
c(media = media, s = s, errore_std = errore_std)

# 1. Varianza ignota: t di Student con n - 1 gradi di libertà
ic_99_media <- media + c(-1, 1) * qt(0.99, df = n - 1) * errore_std
ic_99_media

# 2. H0: mu = 40 contro H1: mu diverso da 40
statistica <- (media - 40) / errore_std
p_value <- 1 * (1 - pt(abs(statistica), df = n - 1))
decisione <- if (p_value < 0.05) "rifiuto" else "non rifiuto"
c(statistica = statistica, critico = qt(0.975, df = n - 1), p_value = p_value)
decisione

# 3. Proporzione, approssimazione normale
stima_p <- 18 / 100
ic_99_p <- stima_p + c(-1, 1) * qnorm(0.99) * sqrt(stima_p * (1 - stima_p) / 100)
ic_99_p

# normalità dei tempi, richiesta con un campione così piccolo
shapiro.test(x)
