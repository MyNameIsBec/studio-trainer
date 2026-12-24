# fattori nell'altro ordine, lm() e anova(), aggregate(), livelli in un altro ordine
data(quakes)
q <- within(quakes, {
  depth_class <- factor(depth > mean(depth), labels = c("superficiale", "profondo"))
  mag_class <- cut(mag, c(0, quantile(mag, 0.75), Inf), right = FALSE, labels = c("standard", "high"))
})
medie_depth <- aggregate(stations ~ depth_class, q, mean)
medie_mag <- aggregate(stations ~ mag_class, q, mean)
medie_combinazioni <- aggregate(stations ~ mag_class + depth_class, q, mean)
boxplot(stations ~ mag_class * depth_class, data = q)
modello <- lm(stations ~ mag_class * depth_class, data = q)
tab_anova <- anova(modello)
decisioni <- c("non rifiuto", "rifiuto", "rifiuto")
tk <- TukeyHSD(aov(modello))$`mag_class:depth_class`
p_tukey <- round(tk[, "p adj"], 4)
coppie <- rownames(tk)[tk[, "p adj"] < 0.05]
