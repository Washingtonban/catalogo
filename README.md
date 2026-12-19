# Catálogo Artlumi

## Para humanos

Catálogo estático da Artlumi. A letra de nascimento pode ser personalizada e enviada pelo WhatsApp. A prévia é ilustrativa; a produção confere o arquivo final. Sem pagamento no site.

O kit organizador de gaveta está em `/organizador/`: escolha a cor e as travas, informe as medidas internas da gaveta (altura, largura e profundidade em cm, com uma casa decimal), compare combinações ou monte seu kit caixa por caixa (inclusive A4) e envie o pedido pelo WhatsApp. Largura e profundidade aceitam 12–120 cm; altura aceita 3–40 cm. Gavetas com pelo menos 7,2 cm recebem caixas de 7 cm; entre 4,7 e 7,1 cm recebem caixas de 4,5 cm; abaixo de 4,7 cm não há opção. O site mostra caixas e espaço livre; preço e prazo são confirmados na conversa.

Para rodar localmente, na raiz: `python3 -m http.server 8000`. Abra `http://localhost:8000/`.

## Para agentes

O organizador lê `assets/organizador/dados.json` para módulos, peças e preços. O pedido usa o código `OG1-`, gerado por `assets/js/organizador-pedido.js`. Em novos códigos, `g` contém largura, profundidade e altura da gaveta em milímetros; códigos antigos com duas medidas continuam aceitos. `a` guarda a altura das caixas derivada da gaveta. A página `/organizador/` usa `assets/js/organizador.js` para as sugestões e `assets/js/organizador-montar.js` para validar colocação, giro, remoção e espaço livre. Kits montados levam `m:1` no OG1; A4 exige esse campo. A interface usa `organizador-app.js`, toque na grade no celular e arrastar da paleta no computador. A página não exibe preços.

O contrato entre exportador e site está em `assets/letra/layout.json` e documentado em `docs/2026-12-16-catalogo-design.md`. O layout atual contém A–Z; as letras com `ok: false` não aparecem no seletor. Para atualizar a geometria, rode o exportador `artlumi-studio/produtos/letra-em-pe/source/exportar.py` no repositório `artlumi-studio` e substitua `assets/letra/layout.json` pelo arquivo exportado. Preserve a versão e o contrato; o site lê apenas o JSON. O contorno Cooper da letra já vem pronto no layout; a fonte Cooper não é distribuída pelo site.

Rode `npm test` para os módulos puros. `LN1-` contém JSON UTF-8 compacto em base64url sem padding. As plaquinhas do layout são `relogio`, `nuvem-data`, `regua` e `cartao-peso-x`; exibem hora `11:55`, data `22-10-2025` em uma linha, altura `48,5 cm` e peso `3,108 kg` calculado dos gramas. O código LN1 mantém data ISO, peso em gramas e altura numérica para o `pedido.py`.

Na prévia 3D, nome e plaquinhas podem ser arrastados livremente, inclusive para fora da letra. Posições com pouco apoio ou peças próximas geram avisos, sem impedir o envio. O pedido inclui `o` somente quando há deslocamentos: cada chave de peça mapeia para `[dx,dy]` em mm, em passos de 0,5 mm e no máximo 220 mm por eixo. A ausência de `o` preserva exatamente o código LN1 anterior. Ao mudar letra ou nome, o site zera todos os deslocamentos, pois o contorno disponível pode mudar. O botão **Voltar ao padrão** também zera `o`.

As bibliotecas locais de prévia 3D devem ficar em `assets/vendor/`: `three.module.js`, `three.core.js`, `OrbitControls.js`, `opentype.min.js` e suas licenças. Após copiar os arquivos, defina `three` e `opentype` como `true` em `assets/vendor/manifest.json`. Sem eles, a página mostra uma prévia 2D ilustrativa. O nome usa Pacifico Regular e os textos das plaquinhas usam Barlow Condensed Medium nas duas prévias. As fontes e respectivas licenças OFL estão em `assets/fonts/`.

Para publicar: configure GitHub Pages na branch principal, pasta raiz; publique os arquivos estáticos. `CNAME` define `catalog.artlumi.com.br` e `.nojekyll` evita processamento Jekyll. Atualize os parâmetros `?v=` ao mudar CSS ou JS.

As quatro plaquinhas podem ser desligadas individualmente. Até dois itens extras podem ser pedidos com uma descrição e aparecem como cartões em branco arrastáveis quando `layout.json` fornecer `extras` e as posições `extra-1`/`extra-2` da letra. O código LN1 omite `s` quando todas as plaquinhas estão presentes e `x` quando não há extras. `s` lista as removidas na ordem `relogio`, `nuvem-data`, `regua`, `cartao-peso-x`; `x` guarda até duas descrições (`{"t":"..."}`). Deslocamentos `o` de peças removidas ou extras ausentes são inválidos. Os extras são desenhados pela Artlumi a partir de imagens enviadas na conversa do WhatsApp.
