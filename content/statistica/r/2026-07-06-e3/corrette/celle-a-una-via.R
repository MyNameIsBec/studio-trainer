# split() e interaction(), summary(aov), Tukey a una via sulle quattro celle
prof <- ifelse(quakes$depth > mean(quakes$depth), "profondo", "superficiale")
magn <- ifelse(quakes$mag < 4.9, "standard", "high")
y <- quakes$stations
medie_depth <- round(sapply(split(y, prof), mean), 1)
medie_mag <- c(mean(y[magn == "high"]), mean(y[magn == "standard"]))
cella <- interaction(magn, prof)
medie_combinazioni <- tapply(y, cella, mean)
stripchart(y ~ cella, vertical = TRUE, method = "jitter")
tab_anova <- summary(aov(y ~ prof * magn))
decisioni <- rep("rifiuto", 3)
tk <- as.data.frame(TukeyHSD(aov(y ~ cella))$cella)
p_tukey <- setNames(tk$`p adj`, rownames(tk))
coppie <- rownames(subset(tk, `p adj` < 0.05))
