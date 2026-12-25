# fallisce: ic_varianza, ic_dev_std
# quantili del chi-quadrato scambiati: l'estremo inferiore supera il superiore
x <- c(63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4)
n <- length(x)
media <- mean(x)
s <- sd(x)
c(media = media, s = s, varianza = s^2)

# 1. H0: mu = 64 contro H1: mu < 64, test t con n - 1 gradi di libertà
statistica <- (media - 64) / (s / sqrt(n))
p_value <- pt(statistica, n - 1)
decisione <- ifelse(p_value < 0.05, "rifiuto", "non rifiuto")
c(statistica = statistica, critico = qt(0.05, n - 1), p_value = p_value)
decisione

# 2. Varianza nota: normale
ic_media <- media + c(-1, 1) * qnorm(0.975) * sqrt(0.25 / n)
ic_media

# 3. Varianza ignota: chi-quadrato
ic_varianza <- (n - 1) * s^2 / qchisq(c(0.025, 0.975), n - 1)
ic_varianza
ic_dev_std <- sqrt(ic_varianza)
ic_dev_std
