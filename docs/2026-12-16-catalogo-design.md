# Catálogo personalizável da Artlumi — desenho

## Para humanos

Site estático em `catalog.artlumi.com.br` (GitHub Pages, repositório `Washingtonban/catalogo`). Cada produto pode ser personalizado: a pessoa escolhe textos e cores da nossa paleta de filamentos, vê uma prévia 3D no navegador, confere e manda o pedido pronto para o WhatsApp da Artlumi (5541991019982). Não há pagamento nem conta no site; o preço é combinado na conversa.

Primeiro produto: **letra de nascimento em pé** — letra grossa (Andika Bold, 180 mm de altura, 22 mm de espessura) que fica em pé, com o nome em cursiva (Playwrite BR) e quatro plaquinhas autorais do gerador `letra-nascimento` (calendário, despertador, cartão de peso e régua) encaixadas em rebaixos na frente.

Decisões do usuário (16/12/2026):
- Plaquinhas: as autorais do `artlumi-studio/produtos/letra-nascimento`, não as do Birth Stats das fotos (BY-NC, só protótipo).
- Formato: em pé, como o S do Samuel (LAB-3), e não plana.
- Nada de fonte Adobe (Cooper) ou contorno de terceiro no site; só fontes OFL.

## Para agentes

### Abordagens consideradas

1. **Prévia no navegador a partir de dados pré-calculados (escolhida).** Um exportador Python (no `artlumi-studio`, onde estão o gerador e as fontes) calcula, para cada letra A–Z, o contorno, o apoio plano e as posições das plaquinhas e do nome, e grava um JSON. O site desenha em 3D (three.js, extrusão de polígonos) e escreve os textos com opentype.js nas mesmas fontes. O 3MF de produção é gerado por nós depois do pedido, a partir do código do pedido.
2. Gerador no servidor (FastAPI do `artlumi-app`): prévia exata, mas exige hospedagem paga, que ainda está pendente. Descartada para a v1.
3. Prévia 2D (PNG/SVG): mais simples, porém pior para vender uma peça em pé. Descartada.

### Partes

**A. Exportador e produção (`artlumi-studio/produtos/letra-em-pe/`)**
- Letra: glifo maiúsculo da Andika Bold escalado para 180 mm de altura e espessura de 22 mm. Apoio: linha de contato horizontal na base, como em `lab/LAB-3/em-pe/gerar.py` (`horizontal_contact`). Se o contato for menor que 40 mm, corta-se a base em linha reta, subindo até atingir 40 mm, com corte máximo de 6 mm. O centro de área precisa cair dentro do contato, com margem de 5 mm. Se não der, a letra fica `ok: false` com o motivo.
- Rebaixos: 1 mm de fundo para as plaquinhas e 4 mm para o nome, com folga de 0,10 mm por lado; 1,2 mm de distância da borda e 1,5 mm entre peças (regras do LAB-3).
- Plaquinhas: as quatro do `letra-nascimento`, com escala entre 0,70 e 1,00 (maior é melhor) e giro em {0, ±15, ±30, ±90}. Nome: faixa reservada para o nome cursivo, com largura de pelo menos 70 mm e altura de 18 a 22 mm, a 0° ou ±90°. Todas as cinco peças precisam caber; senão a letra fica `ok: false`.
- Produção: `pedido.py <código>` decodifica o código do pedido (abaixo) e grava, numa pasta de pedido, letra com rebaixos, plaquinhas com textos, nome e 3MF Bambu com as cores escolhidas (`lib/bambu_multipart_3mf.py`), além de uma prévia PNG.

**B. Site (`catalogo/`)**
- HTML, CSS e JS sem build (módulos ES), como o `artlumi-site`. Bibliotecas copiadas em `assets/vendor/` com as licenças: three.js com OrbitControls e opentype.js. Fontes OFL em `assets/fonts/`, com os arquivos de licença.
- Páginas: `/` (grade de produtos, por enquanto um só) e `/letra-nascimento/` (personalizador).
- Personalizador: letra (só as `ok: true`), nome (1 a 14 caracteres, letras com acento, espaço e hífen), data (dd/mm/aaaa), hora (hh:mm), peso em gramas (300 a 6000, mostrado como "2,944 kg") e altura em cm (30 a 65). Cores, cada uma escolhida na paleta: letra, plaquinhas, relevos e nome. Prévia 3D com giro, vista de frente por padrão e atualização ao digitar (com debounce). Os textos de exemplo são inventados ("Maria", 05/03/2026, 14:30, 3250 g, 49 cm), nunca dados de um cliente real.
- Conferência: um resumo com a prévia congelada e a caixa "Conferi nomes, datas e cores" libera o botão **Enviar pedido pelo WhatsApp**, que abre `https://wa.me/5541991019982?text=<mensagem>`.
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
  "fontes": {"nome": "PlaywriteBR.ttf", "texto": "Andika-Bold.ttf"},
  "nome": {"espessura_mm": 4, "engrossar_mm": 0.9, "tracking_mm": -3.5},
  "plaquinhas": {
    "calendario": {
      "espessura_mm": 3, "relevo_mm": 1,
      "base": [<polígono>],
      "relevos_fixos": [<polígono>],
      "textos": [{"campo": "data", "parte": "dia_mes|ano|...", "centro": [x, y], "altura_mm": 6.5, "largura_max_mm": 23, "giro": 0}]
    },
    "despertador": {}, "cartao-peso": {}, "regua": {}
  },
  "letras": {
    "S": {
      "ok": true, "motivo": null,
      "contorno": [<polígono>],
      "apoio": {"corte_mm": 0, "contato_mm": 48.7},
      "itens": {
        "calendario": {"pos": [x, y], "giro": 0, "escala": 0.85},
        "nome": {"centro": [x, y], "giro": 0, "largura_max_mm": 120, "altura_mm": 20}
      }
    }
  }
}
```

Coordenadas das plaquinhas são locais (centro em 0,0); o site aplica escala, giro e posição. A ordem é escala, depois giro, depois translação.

### Código do pedido `LN1-…`

JSON compacto `{"v":1,"p":"letra-nascimento","l":"S","n":"Maria","d":"2026-03-05","h":"14:30","g":3250,"a":49,"c":{"letra":"azul-gelo","plaquinhas":"branco","relevos":"azul-marinho","nome":"azul-marinho"}}` em base64url, sem preenchimento. O site e o `pedido.py` validam os mesmos limites.

### Fora da v1

Preço, pagamento, outras fontes, escolha de quais plaquinhas entram, upload de ícone e outros produtos.

### Riscos

- Letras que não cabem: ficam ocultas até um ajuste manual (`parametros` por letra, como no LAB-3).
- Prévia × peça: o nome no navegador é aproximado (sem a união de traços nem o engrossamento exatos). Quem aprova a peça final é o 3MF de produção.
- Nada foi impresso no formato em pé com plaquinhas do `letra-nascimento`: fazer um teste físico antes de divulgar.
