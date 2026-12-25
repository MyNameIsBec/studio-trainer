# formula dell'unione, risposte in percentuale arrotondate
pD <- 65
pCD <- 75 * pD / 100
p_entrambi <- pCD
unione <- 100 - 10
pC <- unione - pD + pCD
p_dolcetto_dato_caffe <- round(100 * pCD / pC, 1)
p_nocaffe_dato_nodolcetto <- round(100 * (1 - (unione - pD) / (100 - pD)), 1)
