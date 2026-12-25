# quantile letto sulle tavole
stima_p <- 0.6
margine <- 1.96 * sqrt(0.6 * 0.4) / sqrt(80)
ic_95 <- c(inferiore = 0.6 - margine, superiore = 0.6 + margine)
ampiezza_n_maggiore <- "diminuisce"
ampiezza_99 <- "aumenta"
