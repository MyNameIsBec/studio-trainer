# fallisce: ic_varianza, ic_dev_std
# quantili del chi-quadrato scambiati: l'estremo inferiore supera il superiore
x <- c(78.5, 81.2, 79.8, 82.0, 80.5, 79.9, 80.1, 79.7, 81.0, 78.8, 79.5, 80.3)
n <- length(x)
media <- mean(x)
s <- sd(x)
c(media = media, s = s, varianza = s^2)

# 1. Test t, coda destra
es <- s / sqrt(n)
statistica <- (media - 80) / es
p_value <- pt(statistica, n - 1, lower.tail = FALSE)
decisione <- ifelse(p_value < 0.05, "rifiuto", "non rifiuto")
c(statistica = statistica, critico = qt(0.95, n - 1), p_value = p_value)
decisione

# 2. Intervallo per la media
ic_media <- media + c(-1, 1) * qt(0.975, n - 1) * es
ic_media

# 3. Intervalli per varianza e deviazione standard
ic_varianza <- (n - 1) * s^2 / qchisq(c(0.025, 0.975), n - 1)
ic_varianza
ic_dev_std <- sqrt(ic_varianza)
ic_dev_std
