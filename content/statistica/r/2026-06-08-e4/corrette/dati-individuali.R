# un dato per studente, media e quantili della normale già centrata, valori arrotondati
x <- rep(c(1, 0), c(48, 32))
stima_p <- mean(x)
es <- sqrt(mean((x - stima_p)^2) / length(x))
ic_95 <- round(qnorm(c(0.025, 0.975), mean = stima_p, sd = es), 3)
ampiezza_n_maggiore <- "Diminuisce"
ampiezza_99 <- "Aumenta"
