# tutto con le formule, valori arrotondati e senza nomi
attach(quakes)
n <- length(mag)
T <- function(x) sum(x) / n
media <- c(T(depth), T(mag), T(stations))
medie <- round(media, 2)
mediane <- c(sort(depth)[500] + sort(depth)[501], sort(mag)[500] + sort(mag)[501], sort(stations)[500] + sort(stations)[501]) / 2
s <- function(x) sqrt(sum((x - T(x))^2) / (n - 1))
deviazioni <- round(c(s(depth), s(mag), s(stations)), 3)
variabilita <- round(100 * c(s(depth), s(mag), s(stations)) / media, 1)
piu_variabile <- c("depth", "mag", "stations")[variabilita == max(variabilita)]
par(mfrow = c(1, 3)); hist(depth); hist(mag); hist(stations)

superficiale <- depth <= T(depth)
depth_class <- character(n)
depth_class[superficiale] <- "superficiale"
depth_class[!superficiale] <- "profondo"
freq_ass <- c(sum(!superficiale), sum(superficiale))
freq_rel <- freq_ass / n
gruppi <- split(mag, depth_class)
mag_media <- round(sapply(gruppi, mean), 3)
mag_sd <- round(sapply(gruppi, sd), 3)
par(mfrow = c(1, 1)); boxplot(gruppi)

mag_class <- rep("standard", n)
mag_class[mag >= 4.9] <- "high"
tab_doppia <- table(mag_class, depth_class)
tab_cond <- round(t(tab_doppia) / as.vector(table(depth_class)) * 100, 1)
classe_high <- "superficiale"

plot(stations, mag)
sxy <- sum((stations - T(stations)) * (mag - T(mag))); sxx <- sum((stations - T(stations))^2); syy <- sum((mag - T(mag))^2)
correlazione <- round(sxy / sqrt(sxx * syy), 3)
modello <- lm(mag ~ stations)
b <- sxy / sxx
residui <- mag - (T(mag) - b * T(stations)) - b * stations
r2 <- round(1 - sum(residui^2) / syy, 4)
se <- sqrt(sum(residui^2) / (n - 2) / sxx)
t_pendenza <- b / se
p_pendenza <- 2 * (1 - pt(b / se, n - 2))
plot(modello, which = 1)
