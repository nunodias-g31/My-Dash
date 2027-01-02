#!/bin/sh
# Depois de instalar: o serviço corre, e a app tem por onde lhe falar.
i=0; while [ ! -S /run/my-dash-d/ctl.sock ] && [ $i -lt 20 ]; do sleep 1; i=$((i+1)); done
[ -S /run/my-dash-d/ctl.sock ] || { echo "falta /run/my-dash-d/ctl.sock"; exit 1; }
systemctl is-active --quiet my-dash-d.service || { echo "my-dash-d parado"; exit 1; }
echo ok
