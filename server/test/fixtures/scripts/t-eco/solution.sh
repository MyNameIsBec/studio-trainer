#!/bin/bash
# Conta le righe del file e ne scrive una copia.
if [ $# -ne 1 ]; then
  echo "uso: $0 FILE" >&2
  exit 1
fi
echo "righe: $(wc -l < "$1")"
cp "$1" copia.txt
