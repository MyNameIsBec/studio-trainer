# lm() e anova() con i fattori scambiati, Tukey a una via sulle celle, aggregate()
d <- as.data.frame(CO2)
medie_type <- aggregate(uptake ~ Type, d, mean)
medie_treatment <- aggregate(uptake ~ Treatment, d, mean)
medie_combinazioni <- aggregate(uptake ~ Treatment + Type, d, mean)
d$cella <- interaction(d$Treatment, d$Type)
boxplot(uptake ~ cella, data = d)
tab_anova <- anova(lm(uptake ~ Treatment * Type, data = d))
decisioni <- c("rifiuto", "rifiuto", "non rifiuto")
tk <- TukeyHSD(aov(uptake ~ cella, data = d))$cella
p_tukey <- tk[, "p adj"]
coppie <- rownames(tk)[tk[, "lwr"] * tk[, "upr"] > 0]
