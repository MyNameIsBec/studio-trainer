# prop.test senza correzione, in percentuale
x <- c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20)
statistica <- (mean(x) - 20) / sqrt(var(x) / 10)
p_value <- 1 - pt(statistica, 9)
decisione <- "non rifiuto"
ic_media <- c(mean(x) - 1.96 * sqrt(0.8), mean(x) + 1.96 * sqrt(0.8))
p_sufficienti <- 70
ic_proporzione <- 100 * prop.test(7, 10, correct = FALSE)$conf.int
