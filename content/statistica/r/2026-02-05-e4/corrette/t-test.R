# t.test, chi-quadrato con lower.tail, decisione con il valore critico
x <- c(78.5, 81.2, 79.8, 82.0, 80.5, 79.9, 80.1, 79.7, 81.0, 78.8, 79.5, 80.3)
prova <- t.test(x, mu = 80, alternative = "greater")
statistica <- prova$statistic
p_value <- prova$p.value
decisione <- if (prova$statistic > qt(0.95, prova$parameter)) "Rifiuto" else "Non rifiuto"
ic_media <- t.test(x, conf.level = 0.95)$conf.int
devianza <- sum((x - mean(x))^2)
inf <- devianza / qchisq(0.025, 11, lower.tail = FALSE)
sup <- devianza / qchisq(0.025, 11)
ic_varianza <- c(inferiore = inf, superiore = sup)
ic_dev_std <- c(inferiore = sqrt(inf), superiore = sqrt(sup))
