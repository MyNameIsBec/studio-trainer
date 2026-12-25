# dplyr: IQR su mediana, variabile logica, percentuali, conteggi in forma lunga
library(dplyr)
aria <- airquality |> filter(complete.cases(airquality))
n_oss <- count(aria)$n
variabilita <- aria |> summarise(across(c(Ozone, Solar.R, Wind, Temp), ~ IQR(.x) / median(.x)))
piu_variabile <- "ozone"
boxplot(scale(aria[, 1:4]))
temp_media <- aria |> group_by(Month) |> summarise(media = mean(Temp))
barplot(temp_media$media, names.arg = temp_media$Month)
aria <- aria |> mutate(ozono_alto = Ozone > median(Ozone))
tab_doppia <- count(aria, Month, ozono_alto)
tab_cond <- tab_doppia |> group_by(Month) |> mutate(perc = 100 * n / sum(n)) |> ungroup() |> select(-n)
plot(Ozone ~ Wind, aria)
correlazione <- cor.test(aria$Ozone, aria$Wind)$estimate
modello <- aov(Ozone ~ Wind, data = aria)
t_pendenza <- cor.test(aria$Ozone, aria$Wind)$statistic
p_pendenza <- summary(modello)[[1]][1, "Pr(>F)"]
r2 <- 100 * correlazione^2
previsione <- sum(coef(modello) * c(1, 12))
plot(modello, which = 1)
