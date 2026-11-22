# Modo contínuo
- Agentes ligados ficam salvos no navegador e voltam sozinhos após recarregar.
- Sem sinal por 5 min (`CONTINUOUS_REENTRY_MS`), o agente reentra na direção da sua estratégia; mesmo comportamento no runner.
- A análise não pausa mais com a aba em segundo plano (o navegador ainda pode desacelerar timers).
