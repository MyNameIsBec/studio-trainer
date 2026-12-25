# p-value dalla distribuzione della media, estremi trovati risolvendo pchisq(), risposta logica
x <- c(2.8, 3.4, 3.1, 3.6, 3.0, 3.7, 3.3, 3.5, 2.9, 3.6, 3.1, 3.4)
p_value <- pnorm(mean(x), mean = 3.2, sd = 0.3 / sqrt(12), lower.tail = FALSE)
statistica <- qnorm(p_value, lower.tail = FALSE)
decisione <- ifelse(p_value <= 0.05, "rifiuto", "non rifiuto")
devianza <- sum((x - mean(x))^2)
varianza <- devianza / 11
deviazione <- varianza^(1 / 2)
estremo <- function(p) uniroot(function(v) pchisq(devianza / v, 11) - p, c(0.001, 5), tol = 1e-12)$root
ic_varianza <- c(estremo(0.975), estremo(0.025))
ic_sigma <- c(inf = sqrt(ic_varianza[1]), sup = sqrt(ic_varianza[2]))
sigma_nota <- 0.3
appartiene <- sigma_nota > min(ic_sigma) & sigma_nota < max(ic_sigma)
