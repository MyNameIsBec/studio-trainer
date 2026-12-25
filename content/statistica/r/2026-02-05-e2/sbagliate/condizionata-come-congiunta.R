# fallisce: p_entrambi, p_dolcetto_dato_caffe
# prende 0,75 come probabilità di caffè e dolcetto insieme
p_dolcetto <- 0.65
p_caffe_dato_dolcetto <- 0.75
p_nessuno <- 0.10

# 1. Regola del prodotto
p_entrambi <- p_caffe_dato_dolcetto
p_entrambi

# 2. Prima la probabilità del caffè, dal complementare
p_solo_dolcetto <- p_dolcetto - p_entrambi
p_caffe <- 1 - (p_solo_dolcetto + p_nessuno)
p_caffe
p_dolcetto_dato_caffe <- p_entrambi / p_caffe
p_dolcetto_dato_caffe

# 3. Condizionata a chi non prende il dolcetto
p_nocaffe_dato_nodolcetto <- p_nessuno / (1 - p_dolcetto)
p_nocaffe_dato_nodolcetto
