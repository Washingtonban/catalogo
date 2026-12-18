# Catálogo personalizável da Artlumi — desenho

## Para humanos

Site estático em `catalog.artlumi.com.br` (GitHub Pages, repositório `Washingtonban/catalogo`). Cada produto pode ser personalizado: a pessoa escolhe textos e cores da nossa paleta de filamentos, vê uma prévia 3D no navegador, confere e manda o pedido pronto para o WhatsApp da Artlumi (5541991395612). Não há pagamento nem conta no site; o preço é combinado na conversa.

Primeiro produto: **letra de nascimento em pé** — letra grossa (contorno Cooper pronto no layout, 180 mm de altura, 22 mm de espessura) que fica em pé, com o nome em Pacifico Regular e quatro plaquinhas autorais do gerador `letra-nascimento` (`relogio`, `nuvem-data`, `regua` e `cartao-peso-x`) encaixadas em rebaixos na frente. Os textos das plaquinhas usam Barlow Condensed Medium.

Decisões do usuário (16/12/2026):
- Plaquinhas: as autorais do `artlumi-studio/produtos/letra-nascimento`, não as do Birth Stats das fotos (BY-NC, só protótipo).
- Formato: em pé, como o S do Samuel (LAB-3), e não plana.
- A fonte Cooper não é distribuída pelo site: somente o contorno já exportado no layout. As fontes de texto distribuídas são OFL.

## Para agentes

### Abordagens consideradas

1. **Prévia no navegador a partir de dados pré-calculados (escolhida).** Um exportador Python (no `artlumi-studio`, onde estão o gerador e as fontes) calcula, para cada letra A–Z, o contorno, o apoio plano e as posições das plaquinhas e do nome, e grava um JSON. O site desenha em 3D (three.js, extrusão de polígonos) e escreve os textos com opentype.js nas mesmas fontes. O 3MF de produção é gerado por nós depois do pedido, a partir do código do pedido.
2. Gerador no servidor (FastAPI do `artlumi-app`): prévia exata, mas exige hospedagem paga, que ainda está pendente. Descartada para a v1.
3. Prévia 2D (PNG/SVG): mais simples, porém pior para vender uma peça em pé. Descartada.

### Partes

**A. Exportador e produção (`artlumi-studio/produtos/letra-em-pe/`)**
- Letra: contorno Cooper pré-calculado pelo exportador para 180 mm de altura e espessura de 22 mm. A fonte Cooper não está no repositório do site. Apoio: linha de contato horizontal na base, como em `lab/LAB-3/em-pe/gerar.py` (`horizontal_contact`). Se o contato for menor que 40 mm, corta-se a base em linha reta, subindo até atingir 40 mm, com corte máximo de 6 mm. O centro de área precisa cair dentro do contato, com margem de 5 mm. Se não der, a letra fica `ok: false` com o motivo.
- Rebaixos: 1 mm de fundo para as plaquinhas e 4 mm para o nome, com folga de 0,10 mm por lado; 1,2 mm de distância da borda e 1,5 mm entre peças (regras do LAB-3).
- Plaquinhas: as quatro do `letra-nascimento`, com escala entre 0,70 e 1,00 (maior é melhor) e giro em {0, ±15, ±30, ±90}. Nome: faixa reservada para o nome cursivo, com largura de pelo menos 70 mm e altura de 18 a 22 mm, a 0° ou ±90°. Todas as cinco peças precisam caber; senão a letra fica `ok: false`.
- Produção: `pedido.py <código>` decodifica o código do pedido (abaixo) e grava, numa pasta de pedido, letra com rebaixos, plaquinhas com textos, nome e 3MF Bambu com as cores escolhidas (`lib/bambu_multipart_3mf.py`), além de uma prévia PNG.

**B. Site (`catalogo/`)**
- HTML, CSS e JS sem build (módulos ES), como o `artlumi-site`. Bibliotecas copiadas em `assets/vendor/` com as licenças: three.js com OrbitControls e opentype.js. Pacifico Regular (nome) e Barlow Condensed Medium (plaquinhas) em `assets/fonts/`, com os arquivos de licença OFL.
- Páginas: `/` (grade de produtos, por enquanto um só) e `/letra-nascimento/` (personalizador).
- Personalizador: letra (só as `ok: true`), nome (1 a 14 caracteres, letras com acento, espaço e hífen), data (entrada ISO; na plaquinha `dd-mm-aaaa` em uma linha), hora (hh:mm), peso em gramas (300 a 6000, mostrado com três casas como "3,108 kg") e altura em cm (30 a 65, uma casa decimal como "48,5 cm"). Cores, cada uma escolhida na paleta: letra, plaquinhas, relevos e nome. Prévia 3D com giro, vista de frente por padrão e atualização ao digitar (com debounce). Os textos de exemplo são inventados ("Maria", 22-10-2025, 11:55, 3108 g, 48,5 cm), nunca dados de um cliente real.
- Conferência: um resumo com a prévia congelada e a caixa "Conferi nomes, datas e cores" libera o botão **Enviar pedido pelo WhatsApp**, que abre `https://wa.me/5541991395612?text=<mensagem>`.
- Mensagem: lista legível dos campos e cores e, no fim, `Código: LN1-<base64url do JSON compacto>`.
- Paleta: `assets/paleta.json` com os PLA que temos, cada um com `id`, `nome` e `hex`, e `aproximada: true` quando a cor não foi medida.
- Visual: tokens do `artlumi-site/assets/style.css` (creme, verde, tinta, raio de 22 px), com modo escuro opcional. Mobile primeiro, com a prévia no alto e o formulário abaixo.
- `CNAME` com `catalog.artlumi.com.br` (o DNS no Registro.br já aponta para `washingtonban.github.io`).

### Contrato de dados `assets/letra/layout.json` (exportador → site)

Unidades em mm. Origem: canto inferior esquerdo do contorno da letra, com y para cima. Polígono = `{"exterior": [[x, y], ...], "furos": [[[x, y], ...], ...]}`.

```json
{
  "versao": 1,
  "letra": {"altura_mm": 180, "espessura_mm": 22, "rebaixo_plaquinha_mm": 1, "rebaixo_nome_mm": 4},
  "fontes": {"nome": "Pacifico-Regular.ttf", "texto": "BarlowCondensed-Medium.ttf"},
  "nome": {"espessura_mm": 4, "engrossar_mm": 0.9, "tracking_mm": -3.5},
  "plaquinhas": {
    "nuvem-data": {
      "espessura_mm": 3, "relevo_mm": 1,
      "base": [<polígono>],
      "relevos_fixos": [<polígono>],
      "textos": [{"campo": "data", "parte": "completa", "centro": [x, y], "altura_mm": 5.3, "largura_max_mm": 32.62, "giro": 0}]
    },
    "relogio": {}, "regua": {}, "cartao-peso-x": {}
  },
  "letras": {
    "S": {
      "ok": true, "motivo": null,
      "contorno": [<polígono>],
      "apoio": {"corte_mm": 0, "contato_mm": 48.7},
      "itens": {
        "nuvem-data": {"pos": [x, y], "giro": 0, "escala": 1},
        "nome": {"centro": [x, y], "giro": 0, "largura_max_mm": 120, "altura_mm": 20}
      }
    }
  }
}
```

Coordenadas das plaquinhas são locais (centro em 0,0); o site aplica escala, giro e posição. A ordem é escala, depois giro, depois translação.

### Código do pedido `LN1-…`

JSON compacto `{"v":1,"p":"letra-nascimento","l":"S","n":"Maria","d":"2025-10-22","h":"11:55","g":3108,"a":48.5,"c":{"letra":"azul-gelo","plaquinhas":"branco","relevos":"azul-marinho","nome":"azul-marinho"}}` em base64url, sem preenchimento. O site e o `pedido.py` validam os mesmos limites.

O campo opcional `o` contém deslocamentos em mm no sistema do layout, com x para a direita e y para cima. Exemplo: `"o":{"nome":[-0.5,2],"relogio":[1,0]}`. Chaves permitidas: `nome`, `relogio`, `nuvem-data`, `regua`, `cartao-peso-x`. Cada coordenada é múltiplo de 0,5 e fica entre -220 e 220. Pares `[0,0]` e o objeto vazio são omitidos. Pedido sem `o` usa as posições padrão e mantém o código LN1 antigo. A posição final soma o deslocamento a `itens[chave].pos` ou `itens.nome.centro`; giro e escala permanecem iguais.

Posição válida: ao menos 35% da base de cada plaquinha (teste desde 17/12/2026; o layout padrão usa 50%) e 60% do nome sobre a letra; bases de plaquinhas separadas por 1,5 mm; base de plaquinha separada por 1,5 mm do rebaixo do nome (contorno + 0,2 mm). Rebaixos existem apenas onde há letra. A produção é a autoridade dessas regras e informa a peça e a regra na mensagem de erro. O site testa as mesmas regras na prévia; posições problemáticas ficam vermelhas e geram avisos, sem voltar à posição anterior. Mudar letra ou nome zera todos os deslocamentos.

### Fora da v1

Preço, pagamento, outras fontes, upload de ícone e outros produtos.

### Riscos

- Letras que não cabem: ficam ocultas até um ajuste manual (`parametros` por letra, como no LAB-3).
- Prévia × peça: o nome no navegador é aproximado (sem a união de traços nem o engrossamento exatos). Quem aprova a peça final é o 3MF de produção.
- Nada foi impresso no formato em pé com plaquinhas do `letra-nascimento`: fazer um teste físico antes de divulgar.

## Decisão de 17/12/2026 — movimento livre

O deslocamento de todas as peças vai até ±220 mm por eixo, em passos de 0,5 mm. Apoio mínimo de 35% das plaquinhas, 60% do nome e distâncias de 1,5 mm viraram avisos. O site destaca as peças em vermelho, mantém a posição ao soltar e lista os avisos na revisão. A produção grava `avisos_posicao` em `relatorio.json`, gera as peças mesmo fora da letra e abre rebaixos apenas na interseção com a letra. Esta decisão substitui a regra de posição válida descrita acima.

## Decisão de 17/12/2026 — plaquinhas opcionais e itens extras

As quatro plaquinhas têm caixas de seleção marcadas por padrão. Desmarcar uma remove apenas sua peça e seu rebaixo, sem reorganizar as outras; o nome permanece obrigatório. O cliente pode incluir até dois extras, com descrição de 1 a 40 caracteres (letras com acento, números, espaço e `. , - ( ) /`). Cada extra é mostrado como a base em branco do cartão de peso, sem texto ou relevo, e pode ser arrastado. A mensagem do WhatsApp pede uma imagem de referência para cada extra. A Artlumi desenha o objeto real depois.

O layout v1 ganha `extras: {"espessura_mm": ..., "base": [<polígonos>]}` na raiz e, em cada letra `ok`, posições opcionais `itens.extra-1` e `itens.extra-2` no mesmo formato das plaquinhas. Se uma posição faltar, o controle correspondente fica indisponível naquela letra. Os extras usam as mesmas regras de apoio e distância das plaquinhas, incluindo avisos de posição, e recebem rebaixo de 1 mm com folga de 0,1 mm. A produção gera `PLAQUINHA - EXTRA-1.3mf` e `PLAQUINHA - EXTRA-2.3mf` com a base em branco.

No LN1, `s` é a lista opcional de plaquinhas removidas, sem repetição e na ordem `relogio`, `nuvem-data`, `regua`, `cartao-peso-x`. `x` é a lista opcional de um ou dois objetos `{"t":"descrição"}`; o índice define `extra-1` e `extra-2`. `o` também aceita essas duas chaves, em passos de 0,5 mm e até ±220 mm por eixo; não aceita peça removida nem extra ausente. Sem os campos novos, o código continua idêntico ao anterior. Os avisos consideram somente peças presentes e não bloqueiam o pedido.
