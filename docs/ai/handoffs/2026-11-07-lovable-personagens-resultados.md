---
agent: lovable
date: 2026-11-07
title: Identidade visual dos agentes e resultados no escritório
status: done
---
- Perfis estáveis em agent-appearance.ts: sete roupas distintas, altura/largura e óculos, headset ou boné. office-character.ts clona apenas materiais personalizados, preserva skin e modelo base e descarta recursos individuais ao desmontar.
- Tokens --agent-* em styles.css e design documentado. Um único GLB; nenhum download adicional por agente.
- officeResult em office-state.ts classifica P&L líquido recebido, indisponível, zero arredondado e ocultação de valores. Operações encerradas dizem Última operação; seleção não apaga cores financeiras.
- OfficeScene.tsx prioriza e mantém visíveis rótulos de posições abertas, incluindo ativo, SIMULADO/BACKEND e resultado; avisos limitados e reposicionados no celular.
- 18 testes relacionados passaram. Browser desktop 1280×1800 e móvel 390×844: personagens e modelos renderizaram, operação de teste LONG lucrativa e SHORT negativa exibiram valores líquidos acompanhando SOL real. Fixtures apenas no browser isolado, removidas ao final; zero POST /orders, zero erros e nenhum overflow.
- Build OK. Fluidez na GPU real não verificada: conferir Autônomo no preview. Aparência usa a mesma base humana com diferenças de roupa, acessórios e proporções, não sete modelos faciais separados.