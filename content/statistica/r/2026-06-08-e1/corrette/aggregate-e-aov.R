# aggregate() e colonne del dataset, cut() per le classi, aov() al posto di lm(), percentuali
dati <- as.data.frame(state.x77)
dati <- cbind(dati, state.region)
names(dati)[4] <- "Life.Exp"
reddito_media <- summary(dati$Income)["Mean"]
reddito_mediana <- quantile(dati$Income, 0.5)
reddito_sd <- sqrt(var(dati$Income))
plot(density(dati$Income))
n_stati <- aggregate(Income ~ state.region, data = dati, FUN = length)
reddito_regione <- aggregate(Income ~ state.region, data = dati, FUN = mean)

analf_media <- aggregate(dati$Illiteracy, by = list(regione = dati$state.region), FUN = mean)
analf_mediana <- aggregate(Illiteracy ~ state.region, dati, median)
analf_sd <- aggregate(Illiteracy ~ state.region, dati, sd)
stripchart(Illiteracy ~ state.region, data = dati, vertical = TRUE)

soglia <- summary(dati$Income)[["1st Qu."]]
dati$low_income <- cut(dati$Income, c(-Inf, soglia, Inf), labels = c("low", "standard"))
tab_doppia <- addmargins(xtabs(~ low_income + state.region, data = dati))
tab_cond <- round(100 * proportions(table(dati$state.region, dati$low_income), 1), 1)

correlazione <- cor.test(~ Illiteracy + Life.Exp, data = dati)$estimate
modello <- aov(Life.Exp ~ Illiteracy, data = dati)
tabella <- anova(modello)
r2 <- 100 * tabella["Illiteracy", "Sum Sq"] / sum(tabella[["Sum Sq"]])
t_pendenza <- -sqrt(tabella["Illiteracy", "F value"])
p_pendenza <- tabella["Illiteracy", "Pr(>F)"]
plot(Life.Exp ~ Illiteracy, data = dati)
residui <- resid(modello)
hist(residui)
