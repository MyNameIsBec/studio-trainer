# fallisce: p_tukey, coppie
# test t a coppie senza correzione per i confronti multipli: una coppia in più risulta significativa
data(CO2)
table(CO2$Type, CO2$Treatment)

# 1. Medie
medie_type <- tapply(CO2$uptake, CO2$Type, mean)
medie_treatment <- tapply(CO2$uptake, CO2$Treatment, mean)
medie_combinazioni <- tapply(CO2$uptake, list(CO2$Type, CO2$Treatment), mean)
medie_type
medie_treatment
medie_combinazioni

# 2. Grafici
par(mfrow = c(1, 2))
boxplot(uptake ~ Treatment + Type, data = CO2, las = 2, cex.axis = 0.6, xlab = "", ylab = "uptake")
interaction.plot(CO2$Treatment, CO2$Type, CO2$uptake, xlab = "Treatment", ylab = "uptake medio", trace.label = "Type")
par(mfrow = c(1, 1))

# 3. ANOVA a due vie con interazione
modello <- aov(uptake ~ Type * Treatment, data = CO2)
tab_anova <- anova(modello)
tab_anova
decisioni <- ifelse(tab_anova[1:3, "Pr(>F)"] < 0.05, "rifiuto", "non rifiuto")
decisioni

# 4. Confronti multipli
confronti <- TukeyHSD(modello)
confronti
cella <- interaction(CO2$Type, CO2$Treatment, sep = ":")
t_coppie <- pairwise.t.test(CO2$uptake, cella, p.adjust.method = "none")$p.value
indici <- which(!is.na(t_coppie), arr.ind = TRUE)
p_tukey <- setNames(t_coppie[indici], paste(rownames(t_coppie)[indici[, 1]], colnames(t_coppie)[indici[, 2]], sep = "-"))
coppie <- names(p_tukey)[p_tukey < 0.05]
coppie

# assunzioni
shapiro.test(residuals(modello))
bartlett.test(uptake ~ interaction(Type, Treatment), data = CO2)
