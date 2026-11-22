# Banco de design (fonte única de estilo)

Inspiração: Apple (clareza), Airbnb (cartões arredondados), Nubank/Nubank Invest (roxo, números grandes).

## Tokens (definidos em `src/styles.css`, nunca use cor fixa)
| Token | Uso |
|---|---|
| `--background` / `--card` | fundo escuro arroxeado / painéis |
| `--primary` (roxo) | ação principal, destaques, links |
| `--bull` (verde) / `--bear` (vermelho) | lucro/alta e prejuízo/queda — só para números de mercado |
| `--muted-foreground` | textos secundários |
| `--radius` 0.875rem | cantos; cartões usam `rounded-2xl` |

Fontes: **Manrope** (texto) e **JetBrains Mono** (preços, códigos). Números sempre com classe `tabular`.

## Componentes padrão
- Cartão: `className="panel p-5"` + título `panel-title`
- Botões: `@/components/ui/button` (default, outline, ghost, destructive)
- Indicador ao vivo: bolinha `bg-bull animate-pulse` + horário; desatualizado = `text-destructive`
- Fitas rotativas: `components/Tapes.tsx` (`tape` + `tape-track`)
- Ícones: `lucide-react`, tamanho `size-4`

## Assets
Imagens geradas ou enviadas: `src/assets/` (ponteiros `.asset.json` para CDN). Registre cada asset novo na tabela abaixo.

| Arquivo | Onde aparece | Origem |
|---|---|---|
| `models/office-agent.glb.asset.json` | Personagens articulados do escritório | Quaternius Male Suit, CC0 |

## Textos
Português do Brasil, frases curtas. Toda simulação diz "simulada"/"demonstração"; nunca prometa lucro.

## Ambiente Trace Office 2.0
A imagem enviada orienta apenas o escritório 3D: madeira clara, vidro com caixilhos escuros, paredes claras, iluminação quente, sofá amarelo e poltronas coral. Tokens `--scene-*` em styles.css; as telas financeiras preservam o tema atual. Salas e móveis compartilham coordenadas com a navegação.

Personagens: perfis individuais em agent-appearance.ts, cores semânticas `--agent-*` (líder azul, repórter coral, pesquisador mostarda, técnico ciano, quant violeta, risco verde-petróleo e executor claro), acessórios leves e proporções distintas. Lucro/prejuízo continuam exclusivamente `--bull`/`--bear`, sem confundir cor da roupa com resultado.
Rótulos: nome em destaque, atividade secundária, posição separada por linha e sempre neutra; ativo e resultado aberto aparecem somente com posição. A última linha mostra o acumulado líquido de todas as operações encerradas, com ▲/▼ e origem SIMULADO/BACKEND/MISTO, mesmo sem posição. Resultado aberto não entra no acumulado realizado; preços ausentes marcam acumulado parcial.
