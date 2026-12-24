# aggregate, coefficiente di variazione in percentuale, entropia normalizzata
d <- LifeCycleSavings
variabilita <- 100 * apply(d[c("sr", "dpi")], 2, sd) / colMeans(d[c("sr", "dpi")])
piu_variabile <- which.max(variabilita)
plot(density(d$sr)); plot(density(d$dpi))
b <- min(d$pop15) + diff(range(d$pop15)) * (1:2) / 3
d$pop15_cat <- c("basso", "medio", "alto")[findInterval(d$pop15, b) + 1]
sr_media <- aggregate(sr ~ pop15_cat, d, mean)
sr_mediana <- aggregate(sr ~ pop15_cat, d, median)
sr_sd <- aggregate(sr ~ pop15_cat, d, sd)
boxplot(sr ~ pop15_cat, data = d)
freq_ass <- as.data.frame(table(d$pop15_cat))
freq_rel <- proportions(table(d$pop15_cat))
eterogeneita <- -sum(freq_rel * log2(freq_rel)) / log2(3)
plot(d$dpi, d$sr)
modello <- lm(d$sr ~ d$dpi)
correlazione <- cor(d[1:5])["sr", "dpi"]
r2 <- summary(modello)$r.squared
t_pendenza <- coef(summary(modello))[2, 3]
p_pendenza <- anova(modello)[1, 5]
residui <- resid(modello)
plot(modello, which = 1:2)
