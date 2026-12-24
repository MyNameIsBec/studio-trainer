# dplyr: IQR su mediana, variabile logica, conteggi in forma lunga, percentuali
library(dplyr)
b <- MASS::Boston
variabilita <- b |> summarise(medv = IQR(medv) / median(medv), lstat = IQR(lstat) / median(lstat))
piu_variabile <- "lstat"
boxplot(scale(b[, c("medv", "lstat")]))
g <- group_by(b, chas)
medv_media <- summarise(g, m = mean(medv))
medv_mediana <- summarise(g, m = median(medv))
medv_sd <- summarise(g, s = sqrt(mean((medv - mean(medv))^2)))
boxplot(medv ~ factor(chas, labels = c("no", "si")), data = b)
b <- mutate(b, high_medv = medv > quantile(medv, 0.75))
tab_doppia <- count(b, chas, high_medv)
tab_cond <- tab_doppia |> group_by(chas) |> mutate(perc = 100 * n / sum(n)) |> ungroup() |> select(-n)
plot(medv ~ lstat, data = b)
modello <- aov(medv ~ lstat, data = b)
correlazione <- cor.test(b$medv, b$lstat)$estimate
t_pendenza <- cor.test(b$medv, b$lstat)$statistic
p_pendenza <- cor.test(b$medv, b$lstat)$p.value
r2 <- 100 * correlazione^2
residui <- b$medv - fitted(modello)
plot(b$lstat, residui)
