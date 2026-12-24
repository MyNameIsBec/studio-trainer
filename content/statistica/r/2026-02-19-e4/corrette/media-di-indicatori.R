# la proporzione come media di 0 e 1, con sd()
x <- c(22, 18, 25, 30, 16, 21, 15, 24, 17, 20)
m <- summary(lm(I(x - 20) ~ 1))$coefficients
statistica <- m[, "t value"]
p_value <- m[, "Pr(>|t|)"] / 2
decisione <- "Non rifiuto"
ic_media <- mean(x) + qnorm(c(0.025, 0.975)) * sqrt(8 / 10)
s01 <- as.numeric(x >= 18)
p_sufficienti <- mean(s01)
ic_proporzione <- mean(s01) + c(-1, 1) * 1.96 * sd(s01) / sqrt(10)
