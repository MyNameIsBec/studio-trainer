#!/bin/bash
if [ $# -ne 1 ]; then
    echo "Uso: $0 directory" >&2
    exit 1
fi
if [ ! -d "$1" ]; then
    echo "Errore: $1 non è una directory" >&2
    exit 1
fi

# rw- (6) per il proprietario, --x (1) per il gruppo, r-- (4) per gli altri: permessi esattamente 614
for f in "$1"/*; do
    [ -f "$f" ] || continue
    if [ "$(stat -c %a "$f")" = "614" ]; then
        basename "$f"
    fi
done
