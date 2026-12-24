# modello additivo con il reddito per primo: altri p-value di Tukey, ugualmente validi
dati <- as.data.frame(state.x77)
names(dati)[4] <- "vita"
dati$zona <- state.region
dati$classe <- factor(dati$Income <= quantile(dati$Income, 0.25), levels = c(TRUE, FALSE), labels = c("low", "standard"))
medie_regione <- with(dati, tapply(vita, zona, mean))
medie_low_income <- with(dati, tapply(vita, classe, mean))
medie_combinazioni <- with(dati, tapply(vita, list(classe, zona), mean))
boxplot(vita ~ classe * zona, data = dati)
tab_anova <- summary(aov(vita ~ classe * zona, data = dati))[[1]]
decisioni <- ifelse(tab_anova[1:3, 5] < 0.05, "Rifiuto", "Non rifiuto")
tk <- TukeyHSD(aov(vita ~ classe + zona, data = dati))$zona
p_tukey <- tk[, "p adj"]
coppie <- rownames(tk)[tk[, "p adj"] < 0.05]
