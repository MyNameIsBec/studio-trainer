# t.test e prop.test con la correzione di continuità
x <- c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20)
prova <- t.test(x, mu = 20, alternative = "greater", conf.level = 0.99)
statistica <- prova$statistic
p_value <- prova$p.value
decisione <- if (prova$statistic > qt(0.99, 9)) "Rifiuto" else "Non rifiuto"
ic_media <- qnorm(c(0.025, 0.975), mean(x), sqrt(8 / 10))
prop <- prop.test(sum(x >= 18), 10)
p_sufficienti <- prop$estimate
ic_proporzione <- prop$conf.int
