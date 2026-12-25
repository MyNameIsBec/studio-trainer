# classi come colonne del dataset, aov al posto di lm, aggregate, tabelle con i totali, ggplot2
data(quakes)
library(ggplot2)
colonne <- quakes[, c("depth", "mag", "stations")]
medie <- colMeans(colonne)
mediane <- apply(colonne, 2, median)
deviazioni <- sqrt(diag(var(colonne)))
variabilita <- sort(deviazioni / medie, decreasing = TRUE)
piu_variabile <- which.max(variabilita)
print(ggplot(quakes, aes(depth)) + geom_histogram(bins = 20))
ggplot(quakes, aes(stations)) + geom_histogram(bins = 20)

quakes$depth_class <- cut(quakes$depth, c(-Inf, mean(quakes$depth), Inf), labels = c("superficiale", "profondo"))
freq_ass <- as.data.frame(table(quakes$depth_class))
freq_rel <- addmargins(prop.table(table(quakes$depth_class)))
mag_media <- aggregate(mag ~ depth_class, data = quakes, FUN = mean)
mag_sd <- aggregate(mag ~ depth_class, data = quakes, FUN = sd)
ggplot(quakes, aes(depth_class, mag)) + geom_boxplot()

quakes$mag_class <- factor(quakes$mag >= quantile(quakes$mag, 0.75), labels = c("standard", "high"))
tab_doppia <- addmargins(xtabs(~ depth_class + mag_class, quakes))
tab_cond <- as.data.frame(proportions(table(quakes$depth_class, quakes$mag_class), 1))
classe_high <- names(which.max(tapply(quakes$mag_class == "high", quakes$depth_class, mean)))

ggplot(quakes, aes(stations, mag)) + geom_point() + geom_smooth(method = "lm", formula = y ~ x)
correlazione <- cor(quakes[c("mag", "stations")])[1, 2]
modello <- aov(mag ~ stations, data = quakes)
r2 <- summary.lm(modello)$r.squared
t_pendenza <- sqrt(anova(modello)["stations", "F value"])
p_pendenza <- anova(modello)["stations", "Pr(>F)"]
residui <- resid(modello)
hist(residui)
