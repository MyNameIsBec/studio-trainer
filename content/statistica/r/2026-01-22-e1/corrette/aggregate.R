# aggregate e xtabs, deviazione standard con n
d <- na.omit(airquality)
n_oss <- dim(d)[1]
quattro <- d[, 1:4]
variabilita <- apply(quattro, 2, function(x) sqrt(mean(x^2) - mean(x)^2) / mean(x))
piu_variabile <- which.max(variabilita)
boxplot(quattro)
temp_media <- aggregate(Temp ~ Month, data = d, FUN = mean)
plot(temp_media, type = "b")
d$ozono_alto <- 0
d$ozono_alto[d$Ozone > median(d$Ozone)] <- 1
tab_doppia <- xtabs(~ Month + ozono_alto, data = d)
tab_cond <- as.data.frame(proportions(tab_doppia, "Month"))
with(d, plot(Wind, Ozone))
correlazione <- cor(quattro)["Ozone", "Wind"]
modello <- lm(d$Ozone ~ d$Wind)
s <- summary(modello)
t_pendenza <- -sqrt(s$fstatistic["value"])
p_pendenza <- anova(modello)[1, 5]
r2 <- s$r.squared
previsione <- coef(modello)[1] + coef(modello)[2] * 12
qqnorm(resid(modello))
