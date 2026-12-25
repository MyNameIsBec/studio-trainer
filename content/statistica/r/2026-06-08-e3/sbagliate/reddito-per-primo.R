# fallisce: tab_anova, decisioni, p_tukey, coppie
# fattori nell'altro ordine: con celle sbilanciate cambiano la tabella, l'effetto del reddito e i confronti
dati <- as.data.frame(state.x77)
dati$state.region <- state.region
dati$low_income <- factor(ifelse(dati$Income <= quantile(dati$Income, 0.25), "low", "standard"))
table(dati$state.region, dati$low_income)

# 1. Medie
medie_regione <- tapply(dati$`Life Exp`, dati$state.region, mean)
medie_low_income <- tapply(dati$`Life Exp`, dati$low_income, mean)
medie_combinazioni <- tapply(dati$`Life Exp`, list(dati$state.region, dati$low_income), mean)
medie_regione
medie_low_income
medie_combinazioni

# 2. Grafico
par(mar = c(9, 4, 2, 1))
boxplot(`Life Exp` ~ low_income + state.region, data = dati, las = 2, xlab = "", ylab = "Life Exp (anni)")

# 3. ANOVA a due vie con interazione
modello <- aov(`Life Exp` ~ low_income * state.region, data = dati)
tab_anova <- anova(modello)
tab_anova
decisioni <- ifelse(tab_anova[1:3, "Pr(>F)"] < 0.05, "rifiuto", "non rifiuto")
decisioni

# 4. Confronti multipli
confronti <- TukeyHSD(modello)
confronti
p_tukey <- confronti$state.region[, "p adj"]
coppie <- names(p_tukey)[p_tukey < 0.05]
coppie

# assunzioni
shapiro.test(residuals(modello))
bartlett.test(`Life Exp` ~ state.region, data = dati)
