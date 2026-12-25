# fallisce: varianza, deviazione, ic_varianza, ic_sigma
# varianza con divisore n, poi usata negli intervalli
x <- c(2.8, 3.4, 3.1, 3.6, 3.0, 3.7, 3.3, 3.5, 2.9, 3.6, 3.1, 3.4)
n <- length(x)
mean(x)

# 1. Varianza nota: normale standard, H1: mu > 3.2
statistica <- (mean(x) - 3.2) / (sqrt(0.09) / sqrt(n))
p_value <- 1 - pnorm(statistica)
decisione <- if (p_value < 0.05) "rifiuto" else "non rifiuto"
c(statistica = statistica, critico = qnorm(0.95), p_value = p_value)
decisione

# 2. Stime con divisore n - 1
varianza <- mean((x - mean(x))^2)
deviazione <- sqrt(varianza)
c(varianza, deviazione)

# 3. (n - 1) * s^2 / sigma^2 ha distribuzione chi-quadrato con n - 1 gradi di libertà
ic_varianza <- (n - 1) * varianza / qchisq(c(0.975, 0.025), df = n - 1)
ic_sigma <- sqrt(ic_varianza)
ic_varianza
ic_sigma

# 4. Confronto con il valore noto
sigma_nota <- sqrt(0.09)
appartiene <- if (ic_sigma[1] <= sigma_nota && sigma_nota <= ic_sigma[2]) "sì" else "no"
sigma_nota
appartiene

# normalità, richiesta dall'intervallo per la varianza
shapiro.test(x)
