# Kit organizador de gaveta no catálogo — desenho

## Para humanos

Nova página `/organizador/` no catálogo (catalog.artlumi.com.br). A pessoa escolhe a altura da caixa (4,5 ou 7 cm), com ou sem encaixe, a cor (branco, cinza ou preto) e informa a medida interna da gaveta. O site calcula as combinações de caixas que cabem e mostra três delas, com prévia e preço: a mais cara e duas do meio da lista. "Ver mais" mostra as outras, da mais cara para a mais barata. A pessoa escolhe uma e envia o pedido pelo WhatsApp, onde a Artlumi confirma orçamento e prazo. Um botão discreto, "Monte o seu kit", permite montar a gaveta caixa por caixa, inclusive com a A4.

A página responde à pergunta **"Quanto custa organizar sua gaveta?"** com o total do kit e o preço de cada caixa, pela tabela já aprovada. A combinação lisa de 7 cm aparece no site, mas ainda não tem preço: mostra "preço sob consulta". A geometria dessa caixa será gerada depois.

Decisões do usuário (19/12/2026):
- Opções do cliente: altura 4,5 ou 7 cm; com ou sem encaixe; cor; medida da gaveta. As quatro combinações de altura e encaixe ficam disponíveis, inclusive lisa 7 cm.
- Cores: branco, cinza e preto (o cinza existe em estoque; entra na paleta). Travas na cor da caixa.
- Preço visível, com a pergunta "Quanto custa organizar sua gaveta?"; soma das caixas e lista por caixa. Lisa 7 cm: "preço sob consulta".
- O site gera as combinações e a pessoa escolhe uma. Sempre três opções: a mais cara e duas médias, nunca a mais barata entre as três primeiras. "Ver mais" mostra as que ainda não apareceram, em ordem de preço decrescente.
- "Mais cara" quer dizer a mais cara entre combinações equilibradas (três tamanhos ou mais, no máximo metade do espaço em A8), não um kit cheio de A8.
- As sugestões não usam a A4. A A4 fica só no "Monte o seu kit".
- "Monte o seu kit" existe, mas com pouca evidência (no celular arrastar é difícil).
- As sugestões seguem sempre a configuração escolhida antes (altura, encaixe, cor e medida).

## Para agentes

### Abordagens consideradas

1. **O site calcula as combinações no navegador (escolhida).** Funções puras convertem a medida em grade de módulos e preenchem a grade com caixas. Atende qualquer medida, não precisa de servidor e é testável com `node --test`, como os módulos atuais.
2. Tabela pré-calculada em Python para todas as medidas: a regra fica junto da produção, mas o JSON fica grande, as medidas ficam limitadas à tabela e cada ajuste exige gerar tudo de novo. Descartada.
3. Só os 7 arranjos existentes, cortados: quebra em gavetas de outro formato. Descartada.

### Dados de produto (`assets/organizador/dados.json`)

Fonte: `artlumi-studio/produtos/organizador-gaveta` (`source/params.json`, `source/lisa.json`) e os preços aprovados. Copiar à mão nesta versão; um exportador pode vir depois.

- Linha **encaixe**: módulo 39,25 mm, folga 0,4 mm (medida externa = n × módulo − 0,4). Caixas em módulos (largura × profundidade): A4 6 × 8, A5 6 × 4, A6 4 × 3, A7 3 × 2, A8 3 × 1. Não existem A8 dupla nem quádrupla. O encaixe de 7 cm usa o mesmo módulo, as mesmas peças e as mesmas travas do encaixe de 4,5 cm (só a altura muda; ver README do `organizador-gaveta`).
- Linha **lisa**: módulo 39,6 mm, folga 0,4 mm. A5 6 × 4, A6 4 × 3, A7 3 × 2, A8 3 × 1, A8 dupla 3 × 2, A8 quádrupla 6 × 2, A4 8 × 6. A lisa de 7 cm usa as mesmas peças e o mesmo módulo da lisa de 4,5 cm.
- Toda caixa pode girar 90°.
- Preços (R$; travas incluídas no preço da caixa, como nos anúncios):

| Caixa | Encaixe 4,5 | Encaixe 7 | Lisa 4,5 | Lisa 7 |
|---|---|---|---|---|
| A4 | 73,90 | 92,90 | 52,90 | sob consulta |
| A5 | 50,90 | 57,90 | 35,90 | sob consulta |
| A6 | 36,90 | 41,90 | 27,90 | sob consulta |
| A7 | 28,90 | 32,90 | 22,90 | sob consulta |
| A8 | 25,90 | 28,90 | 18,90 | sob consulta |
| A8 dupla | — | — | 24,90 | sob consulta |
| A8 quádrupla | — | — | 32,90 | sob consulta |

### Partes

**A. Entrada.** Largura e profundidade internas da gaveta, em cm com uma casa decimal, de 12 a 120 cm cada. Grade = `floor((medida_mm + folga) / módulo)` em cada eixo, pelo módulo da linha escolhida. Abaixo do campo, o aviso: "Meça por dentro. A gaveta precisa de pelo menos X cm de altura livre" (4,7 cm para 4,5; 7,2 cm para 7). Se a grade não comporta nem uma A8, o site mostra um erro e nenhuma opção. A sobra em cm em cada eixo, `max(0, medida − (grade × módulo − folga))`, aparece na prévia. *(Decisão do Claude.)*

**B. Gerador de combinações (`assets/js/organizador.js`, puro).**
- Entrada: grade (colunas × linhas), linha (encaixe/lisa) e lista de caixas permitidas (sem a A4). Saída: lista de combinações; cada uma tem as caixas com posição na grade e giro.
- **Combinação equilibrada** (decisão do usuário, 19/12/2026): as sugestões só incluem kits com pelo menos três tamanhos diferentes e com no máximo metade da área coberta em A8 (contando A8 dupla e quádrupla como A8). A "mais cara" é a mais cara **entre as equilibradas**, não o máximo absoluto (que seria sempre um kit só de A8). Em grades pequenas, onde não existe combinação com três tamanhos, relaxar para dois tamanhos e, se ainda não houver, aceitar qualquer combinação; o critério de A8 continua valendo sempre que possível. Kits fora dessa regra só pelo "Monte o seu kit".
- Regras: nenhuma sobreposição, tudo dentro da grade; maximizar a área coberta (combinações com menos área coberta que a melhor encontrada são descartadas). Duas combinações são iguais quando têm a mesma contagem de cada caixa; fica uma só por contagem.
- Determinístico: a mesma entrada gera sempre a mesma lista, na mesma ordem.
- Gerar até 12 combinações distintas, com variedade (de muitas caixas pequenas a poucas grandes). Estratégia de preenchimento a critério do construtor (por exemplo, preenchimento guloso por estilos e ordens de tamanho diferentes, com desempate fixo). Tempo de cálculo abaixo de 200 ms num celular médio para grades até 30 × 30.
- Ordenação: preço total decrescente; empate por número de caixas (menos caixas primeiro). Na lisa 7, ordenar pelo preço da lisa 4,5 como referência, sem mostrar o valor.

**C. Escolha das três opções e "ver mais" (puro, testável).**
- Lista ordenada L com n itens (decrescente). Primeira página: L[0] e as duas do meio: `m = floor((n − 1) / 2)`, então L[m] e L[m + 1], ajustando para não repetir L[0] e não usar L[n − 1] quando n ≥ 4.
- n = 1, 2 ou 3: mostrar todas.
- "Ver mais": as que ainda não apareceram, em ordem decrescente, três por vez, até acabar (a mais barata aparece só aqui).
- Mudar altura, encaixe, cor ou medida recalcula tudo e volta à primeira página.

**D. Página `/organizador/`.**
- Mobile primeiro, mesmo visual da letra (tokens de `assets/style.css`). Ordem: configuração (altura, encaixe, cor, medida), título "Quanto custa organizar sua gaveta?", três cartões de opção, "Ver mais opções", botão discreto "Monte o seu kit" (link de texto, não botão cheio), resumo e envio.
- Cada cartão: miniatura da vista de cima na cor escolhida, total do kit (ou "preço sob consulta"), lista "2× A5, 3× A7…" com o preço de cada caixa e a sobra em cm.
- Prévia da opção escolhida: vista de cima 2D (SVG) com a gaveta, as caixas na cor, os nomes das caixas e a sobra hachurada. Botão discreto "Ver em 3D": caixas extrudadas na altura escolhida com three.js (`assets/vendor/`); sem three.js, fica só a vista de cima.
- Resumo e envio, igual à letra: caixa "Conferi a medida da gaveta e as caixas" libera "Enviar pedido pelo WhatsApp".
- Card novo na página inicial e link no cabeçalho.

**E. Monte o seu kit.** Começa da opção selecionada (ou vazio, se nenhuma). Paleta de caixas da linha, **incluindo a A4**. Computador: arrastar para a grade, com encaixe no módulo. Celular: tocar na caixa e depois na posição (toque longo gira); arrastar é opcional. Tocar numa caixa colocada permite girar ou remover. Posições inválidas são recusadas. O total e a sobra se atualizam a cada mudança. O pedido sai pelo mesmo código.

**F. Código do pedido `OG1-…` e mensagem.**
- JSON compacto em base64url sem padding, como o LN1: `{"v":1,"p":"organizador","a":45,"e":1,"c":"cinza","g":[600,320],"k":[["a5",0,0,0],["a7",6,0,1]]}`. `a` = 45 ou 70; `e` = 1 com encaixe, 0 lisa; `g` = largura e profundidade internas em mm; `k` = caixas `[tipo, coluna, linha, giro 0|1]`. Opcional `m:1` quando o kit veio do "Monte o seu kit".
- `c` aceita só `branco`, `cinza` e `preto`. *(Decisão do Claude.)*
- Formato compacto para caber na URL do `wa.me` (grade até 30 × 30, até ~300 caixas): o construtor pode trocar `k` por uma string compacta (por exemplo, índice do tipo + coluna + linha + giro em base36), desde que `validar`, `codificar` e `decodificar` sejam simétricos e testados com a grade máxima só de A8. *(Decisão do Claude.)*
- `validarPedidoOrganizador` checa tipos da linha, giro, limites da grade e sobreposição; `codificar`/`decodificar` com o prefixo `OG1-`.
- Mensagem: "Olá, Artlumi! Quero orçamento e prazo de um *kit organizador de gaveta*.", linha (encaixe/lisa) e altura, cor, medida da gaveta, lista de caixas com quantidade e preço, total (ou "preço sob consulta"), e o código no fim, depois de "*Código do pedido* (não apague):". Mesmo número de WhatsApp da letra (5541991395612). Na lisa de 7 cm, a mensagem e o resumo acrescentam: "Linha lisa 7 cm em preparação: a Artlumi confirma preço e prazo na conversa." *(Decisão do Claude.)*

**G. Paleta.** Adicionar `{"id":"cinza","nome":"Cinza","hex":"#8A8D8F","aproximada":true}` a `assets/paleta.json`. O kit usa só `branco`, `cinza` e `preto`. A letra não ganha o cinza: `app.js` passa a filtrar a paleta por `PALETA_IDS` antes de montar os seletores, e o kit usa a própria lista. *(Decisão do Claude.)*

### Testes (`tests/organizador.test.js`)

Grade 600 × 320 mm gera 15 × 8 (encaixe); determinismo; nenhuma sugestão com A4; sem sobreposição; deduplicação; seleção da primeira página para n = 1…12 (nunca a mais barata quando n ≥ 4); páginas do "ver mais" sem repetição; preço total e "sob consulta" na lisa 7; ida e volta do código OG1 e rejeição de código com sobreposição ou caixa fora da linha.

### Fora desta versão

Geometria e preço da lisa de 7 cm; `pedido.py` de produção para OG1 no `artlumi-studio`; exportador automático de `dados.json`; desconto por kit; pagamento.

### Riscos

- O kit gerado nunca foi impresso como conjunto em gavetas de medidas variadas; a Artlumi confere o pedido na conversa.
- A cor cinza na tela é aproximada.
- Sobra grande em gavetas fora do múltiplo do módulo: o site mostra a sobra; calços não entram no pedido nesta versão.

## Decisão de 19/12/2026 — sem preço na página

O site não mostra preço nesta versão: nem total, nem preço por caixa, nem "sob consulta". Preço e prazo são respondidos no WhatsApp. O título "Quanto custa organizar sua gaveta?" continua, com a resposta "Escolha seu kit e envie pelo WhatsApp: respondemos com preço e prazo." A mensagem do WhatsApp lista linha, altura, cor, medida e caixas, sem valores, e pede orçamento e prazo. A tabela de preços continua em `dados.json` só para ordenar as combinações (regra da mais cara e das médias, invisível para a pessoa).

Correção do gerador: a versão anterior amostrava até 12 combinações por heurística e não achava a mais cara real (60 × 32 encaixe 4,5: mostrava R$ 633,80; a máxima equilibrada é R$ 786,10 entre 205 combinações). O gerador deve considerar todas as contagens possíveis que cobrem a área máxima e respeitam a regra de equilíbrio, ordenar pelo preço, e só então escolher: a mais cara, as duas médias da lista completa e, para "ver mais", até 9 outras espalhadas uniformemente pela faixa de preço até a mais barata (12 no total).
