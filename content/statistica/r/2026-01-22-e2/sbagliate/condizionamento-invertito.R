# fallisce: p_tutoraggio_supera
# dà P(S | T) al posto di P(T | S)
scelta <- c(recupero = 0.5, autonomo = 0.3, tutoraggio = 0.2)
successo <- c(recupero = 0.8, autonomo = 0.5, tutoraggio = 0.9)

# 1. Probabilità totale
contributi <- scelta * successo
contributi
p_supera <- sum(contributi)
p_supera

# 2. Teorema di Bayes
p_tutoraggio_supera <- successo["tutoraggio"]
p_tutoraggio_supera
# per confronto: tutte e tre le modalità fra chi ha superato l'esame
contributi / p_supera
