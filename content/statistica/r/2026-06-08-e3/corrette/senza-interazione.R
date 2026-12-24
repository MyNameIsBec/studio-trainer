# summary(aov); tolta l'interazione non significativa, Tukey sul modello additivo; coppie dagli intervalli
attach(as.data.frame(state.x77))
regione <- state.region
reddito <- ifelse(Income > quantile(Income, 0.25), "standard", "low")
vita <- `Life Exp`
medie_regione <- sapply(split(vita, regione), mean)
medie_low_income <- c(mean(vita[reddito == "low"]), mean(vita[reddito == "standard"]))
medie_combinazioni <- round(tapply(vita, interaction(regione, reddito), mean), 2)
par(mfrow = c(1, 2))
boxplot(vita ~ regione)
boxplot(vita ~ reddito)
completo <- aov(vita ~ regione * reddito)
tab_anova <- summary(completo)
p <- tab_anova[[1]][["Pr(>F)"]][1:3]
decisioni <- c("non rifiuto", "rifiuto")[(p < 0.05) + 1]
additivo <- update(completo, . ~ . - regione:reddito)
confronti <- as.data.frame(TukeyHSD(additivo)$regione)
p_tukey <- setNames(confronti$`p adj`, rownames(confronti))
coppie <- rownames(confronti)[confronti$lwr > 0 | confronti$upr < 0]
