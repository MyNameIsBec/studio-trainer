# t.test e valore critico; chi-quadrato con lower.tail
x <- c(63.2, 64.5, 62.8, 64.1, 63.7, 64.0, 63.5, 64.3, 62.9, 63.8, 64.2, 63.4)
prova <- t.test(x, mu = 64, alternative = "less")
statistica <- prova$statistic
p_value <- prova$p.value
decisione <- if (prova$statistic < qt(0.05, 11)) "Rifiuto" else "Non rifiuto"
ic_media <- qnorm(c(0.025, 0.975), mean(x), 0.5 / sqrt(12))
devianza <- sum((x - mean(x))^2)
ic_varianza <- devianza / qchisq(c(0.025, 0.975), 11, lower.tail = FALSE)
ic_dev_std <- data.frame(inf = sqrt(ic_varianza[1]), sup = sqrt(ic_varianza[2]))
