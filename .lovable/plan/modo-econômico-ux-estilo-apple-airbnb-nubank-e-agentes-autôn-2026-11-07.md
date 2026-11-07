# Modo econômico, UX estilo Apple/Airbnb/Nubank e agentes autônomos

Tudo com ferramentas gratuitas e de código aberto — nada pago.

## 1. Modo econômico (renderização)
- Botão "Econômico / Equilibrado / Alta qualidade" na barra superior, salvo no navegador.
- Econômico: sem sombras e brilhos, resolução reduzida, ~20 quadros/s, bonecos mais simples, pausa automática quando a aba está oculta.
- Detecção automática: se o aparelho for fraco ou a bateria estiver baixa, inicia no econômico.
- Alternativa "Mapa 2D" (plano do escritório leve, sem 3D) para celulares bem fracos.

## 2. Novo visual (inspirado em Apple, Airbnb, Nubank Invest)
- Paleta: fundo claro e limpo com modo escuro, um roxo profundo como cor principal (estilo Nubank), verde/vermelho suaves para lucro/prejuízo.
- Tipografia elegante (Manrope + números tabulares), cantos arredondados grandes, sombras suaves, efeito de vidro nas barras.
- Navegação: barra lateral no computador, barra inferior com ícones no celular (como apps de banco).
- Cartões de resumo no topo: saldo, P&L do dia, agentes operando, risco — grandes e legíveis.
- Transições suaves entre páginas, esqueletos de carregamento em vez de telas vazias, estados vazios com explicação e ação.
- Valores podem ser ocultados com um toque (olho), como no Nubank.
- Aplicado em todas as páginas: Escritório, Mercado, Notícias, Simulação, Integração.

## 3. Escritório com agentes autônomos
- Cada agente tem uma "rotina" própria: trabalhar na mesa, ir ao café, conversar com colegas, visitar a sala de reunião, descansar no lounge.
- Decidem sozinhos a próxima ação com base em energia, tarefa recebida e se estão operando; caminham pelas portas.
- Quem está operando vai sentar no computador e fica lá, com balão acima da cabeça: cripto, lado (compra/venda), P&L em verde/vermelho.
- Botão "Autônomo / Manual": no manual você continua movendo os agentes.
- Painel lateral do agente redesenhado como "ficha": status, operação atual, histórico, humor/energia.
- Sem operação recebida do seu sistema, o balão indica claramente "demonstração".

## 4. Melhorias de engenharia que identifiquei
- Separar a lógica de autonomia (decisões) da cena 3D, com testes.
- Carregar o 3D só depois da página aparecer (mais rápido ao entrar).
- Indicador de conexão do seu backend sempre visível, com reconexão automática.
- Atalhos de teclado (1–5 para páginas, E para modo econômico).
- Acessibilidade: contraste, foco visível, respeito a "reduzir movimento" do sistema.

## Fontes gratuitas usadas
shadcn/ui e Radix (já no projeto), Framer Motion, lucide-react, padrões do Apple Human Interface Guidelines e Airbnb design (públicos). Sem serviços pagos.

## Detalhes técnicos
- `src/lib/performance.ts`: níveis de qualidade (dpr, fps, shadows, geometry LOD), detecção via `navigator.hardwareConcurrency`, `deviceMemory`, Battery API; contexto React persistido em localStorage (lido em useEffect).
- `src/lib/autonomy.ts`: máquina de estados por agente (needs: energy/social/task), escolhe destino de sala usando roteamento existente em `agents.ts`; puro e testado com vitest.
- `OfficeScene.tsx` consome nível de qualidade e estados de autonomia; balões via o layout de labels em lote já existente.
- Tokens novos em `src/styles.css` (light/dark), layout com sidebar/bottom-nav em `__root.tsx`.
- Atualizar AGENTS.md, memória de design e roadmap.
