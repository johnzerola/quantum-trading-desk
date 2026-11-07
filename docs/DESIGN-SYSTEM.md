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
| — | — | — |

## Textos
Português do Brasil, frases curtas. Toda simulação diz "simulada"/"demonstração"; nunca prometa lucro.
