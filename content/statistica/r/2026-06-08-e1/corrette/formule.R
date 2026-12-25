# formule a mano, indici con il divisore n, vettori senza nomi, valori arrotondati
dati <- as.data.frame(state.x77)
dati[["state.region"]] <- as.character(state.region)
regioni <- levels(state.region)
sigma <- function(x) sqrt(sum((x - mean(x))^2) / length(x))
reddito <- dati[, "Income"]
reddito_media <- round(sum(reddito) / 50, 1)
reddito_mediana <- mean(sort(reddito)[25:26])
reddito_sd <- sigma(reddito)
boxplot(reddito)
n_stati <- c(); reddito_regione <- c(); analf_media <- c(); analf_mediana <- c(); analf_sd <- c()
for (r in regioni) {
  quali <- dati$state.region == r
  n_stati <- c(n_stati, sum(quali))
  reddito_regione <- c(reddito_regione, mean(reddito[quali]))
  analf_media <- c(analf_media, round(mean(dati$Illiteracy[quali]), 2))
  analf_mediana <- c(analf_mediana, median(dati$Illiteracy[quali]))
  analf_sd <- c(analf_sd, sigma(dati$Illiteracy[quali]))
}
boxplot(split(dati$Illiteracy, state.region))

low_income <- rep("standard", 50)
low_income[reddito <= 3992.75] <- "low"
low <- sapply(regioni, function(r) sum(low_income == "low" & dati$state.region == r))
tab_doppia <- cbind(low, standard = n_stati - low)
tab_cond <- tab_doppia / n_stati

x <- dati$Illiteracy
y <- dati[, 4]
plot(x, y)
sxy <- sum((x - mean(x)) * (y - mean(y)))
sxx <- sum((x - mean(x))^2)
syy <- sum((y - mean(y))^2)
correlazione <- round(sxy / sqrt(sxx * syy), 3)
modello <- lm(y ~ x)
b <- sxy / sxx
residui <- y - mean(y) - b * (x - mean(x))
r2 <- round(1 - sum(residui^2) / syy, 3)
t_pendenza <- b / sqrt(sum(residui^2) / 48 / sxx)
p_pendenza <- 2 * pt(-abs(t_pendenza), 48)
plot(residui)
abline(h = 0)
