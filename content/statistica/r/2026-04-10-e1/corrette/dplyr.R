# dplyr, IQR su mediana, entropia, ampiezza calcolata a mano
library(dplyr)
s <- LifeCycleSavings
variabilita <- s |> summarise(across(c(sr, dpi), ~ IQR(.x) / median(.x)))
piu_variabile <- "dpi"
boxplot(scale(s[, c("sr", "dpi")]))
passo <- (max(s$pop15) - min(s$pop15)) / 3
s <- s |> mutate(pop15_cat = case_when(pop15 <= min(pop15) + passo ~ "basso", pop15 <= min(pop15) + 2 * passo ~ "medio", TRUE ~ "alto"))
g <- group_by(s, pop15_cat)
sr_media <- summarise(g, m = mean(sr))
sr_mediana <- summarise(g, m = median(sr))
sr_sd <- summarise(g, s = sqrt(mean((sr - mean(sr))^2)))
boxplot(sr ~ pop15_cat, data = s)
freq_ass <- count(s, pop15_cat)
freq_rel <- freq_ass |> mutate(perc = 100 * n / sum(n)) |> select(-n)
f <- freq_ass$n / 50
eterogeneita <- -sum(f * log(f))
plot(sr ~ dpi, data = s)
modello <- aov(sr ~ dpi, data = s)
correlazione <- cor.test(s$sr, s$dpi)$estimate
t_pendenza <- cor.test(s$sr, s$dpi)$statistic
p_pendenza <- summary(modello)[[1]][1, "Pr(>F)"]
r2 <- 100 * correlazione^2
residui <- s$sr - fitted(modello)
plot(residui)
