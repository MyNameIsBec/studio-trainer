# mille studenti: tabella doppia di conteggi, risposte in percentuale
tab <- rbind(R = c(400, 100), A = c(150, 150), T = c(180, 20))
colnames(tab) <- c("superato", "non superato")
p_supera <- 100 * colSums(tab)["superato"] / sum(tab)
p_tutoraggio_supera <- 100 * prop.table(tab, 2)["T", "superato"]
