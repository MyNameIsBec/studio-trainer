# fattori nell'altro ordine, lm() e anova(), aggregate() per le medie
dati <- data.frame(state.x77, state.region)
dati$low_income <- cut(dati$Income, c(0, quantile(dati$Income, 0.25), Inf), labels = c("low", "standard"))
medie_regione <- aggregate(Life.Exp ~ state.region, data = dati, FUN = mean)
medie_low_income <- aggregate(Life.Exp ~ low_income, data = dati, FUN = mean)
medie_combinazioni <- aggregate(Life.Exp ~ state.region + low_income, data = dati, FUN = mean)
interaction.plot(dati$state.region, dati$low_income, dati$Life.Exp)
modello <- lm(Life.Exp ~ low_income * state.region, data = dati)
tab_anova <- anova(modello)
decisioni <- c("rifiuto", "rifiuto", "non rifiuto")
tukey <- TukeyHSD(aov(modello), "state.region")
p_tukey <- round(tukey$state.region[, 4], 4)
coppie <- "South vs North Central"
