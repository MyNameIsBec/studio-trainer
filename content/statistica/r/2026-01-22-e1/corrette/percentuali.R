# coefficiente di variazione e frequenze in percentuale, split
d <- na.omit(airquality)
n_oss <- 111L
v <- as.list(d[1:4])
variabilita <- 100 * sapply(v, function(x) sd(x) / mean(x))
piu_variabile <- "Ozone"
layout(matrix(1:4, 2)); for (x in v) boxplot(x); layout(1)
temp_media <- sapply(split(d$Temp, d$Month), mean)
barplot(temp_media)
ozono_alto <- (d$Ozone > median(d$Ozone)) * 1
tab_doppia <- t(table(ozono_alto, mese = d$Month))
tab_cond <- 100 * tab_doppia / rowSums(tab_doppia)
plot(d$Wind, d$Ozone)
correlazione <- cor(d$Wind, d$Ozone, method = "pearson")
modello <- lm(Ozone ~ Wind, d)
riga <- coef(summary(modello))[2, ]
t_pendenza <- riga[3]
p_pendenza <- riga[4]
r2 <- 1 - deviance(modello) / sum((d$Ozone - mean(d$Ozone))^2)
previsione <- predict(modello, newdata = data.frame(Wind = 12))
plot(d$Wind, resid(modello))
