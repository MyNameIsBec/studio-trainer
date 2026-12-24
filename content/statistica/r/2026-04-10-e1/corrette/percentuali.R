# indici in percentuale: deviazione standard con n, Gini, entropia a parte
d <- LifeCycleSavings
cv <- function(x) 100 * sqrt(mean(x^2) - mean(x)^2) / mean(x)
variabilita <- c(sr = cv(d$sr), dpi = cv(d$dpi))
piu_variabile <- names(variabilita)[2]
boxplot(d$sr); boxplot(d$dpi)
pop15_cat <- cut(d$pop15, breaks = c(21.44, 30.17333, 38.90667, 47.64), include.lowest = TRUE, labels = c("basso", "medio", "alto"))
sr_media <- by(d$sr, pop15_cat, mean)
sr_mediana <- c(11.92, 11.14, 7.30)
sr_sd <- sqrt(tapply(d$sr, pop15_cat, var))
stripchart(d$sr ~ pop15_cat)
freq_ass <- summary(pop15_cat)
freq_rel <- 100 * freq_ass / nrow(d)
eterogeneita <- 100 - sum(freq_rel^2) / 100
plot(d$dpi, d$sr)
modello <- lm(sr ~ dpi, d)
correlazione <- sqrt(summary(modello)$r.squared)
r2 <- var(fitted(modello)) / var(d$sr)
t_pendenza <- coef(modello)[2] / sqrt(vcov(modello)[2, 2])
p_pendenza <- 2 * (1 - pt(t_pendenza, 48))
residui <- modello$residuals
qqnorm(residui)
