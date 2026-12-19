# Kit organizador — plano de execução

## Para humanos

Três blocos, um depois do outro, porque cada um usa o anterior: 1) o cálculo das combinações e o código do pedido, com testes; 2) a página com prévia, preço e envio pelo WhatsApp; 3) o "Monte o seu kit". Depois, capturas de tela no celular e no computador, revisão e publicação. Desenho: `docs/2026-12-19-organizador-design.md`.

## Para agentes

Todas as tarefas seguem o desenho; em caso de dúvida, o desenho vale. Sem build, módulos ES, `npm test` (`node --test`).

### Bloco 1 — [Codex `executar`] módulos puros
- Arquivos: `assets/organizador/dados.json`, `assets/js/organizador.js`, `assets/js/organizador-pedido.js`, `tests/organizador.test.js`, `tests/organizador-pedido.test.js`.
- Teste primeiro (ver falhar), depois implementar.
- `organizador.js`: `grade(medidaMm, linha)`, `gerarCombinacoes(grade, linha, altura)` (equilibradas, sem A4, determinístico, até 12, área máxima, dedupe por contagem, relaxamento em grade pequena), `precoKit(kit, linha, altura)` (`null` = sob consulta), `ordenar`, `primeiraPagina(lista)`, `proximaPagina(lista, exibidas)`, `sobra`.
- `organizador-pedido.js`: `validarPedidoOrganizador`, `codificar`/`decodificar` `OG1-`, `mensagemOrganizador`, `urlWhatsAppOrganizador`.
- Aceite: `npm test` verde (testes antigos inclusive); casos da seção "Testes" do desenho; gerar 30 × 30 em < 200 ms no Node; URL do WhatsApp para 30 × 30 só de A8 < 8000 caracteres.

### Bloco 2 — [Codex `executar`] página
- Arquivos: `organizador/index.html`, `assets/js/organizador-app.js`, `assets/style.css`, `index.html` (card e cabeçalho), `letra-nascimento/index.html` (cabeçalho), `assets/paleta.json` (cinza), `assets/js/app.js` (filtrar por `PALETA_IDS`).
- Partes A, D e G do desenho; prévia SVG de cima; "Ver em 3D" com three.js; resumo e envio.
- Aceite: `npm test` verde; letra sem cinza; página funciona em 390 px e 1280 px; parâmetros `?v=` atualizados.

### Bloco 3 — [Codex `executar`] Monte o seu kit
- Parte E do desenho, no mesmo `organizador-app.js` (ou `organizador-montar.js`), com a lógica de colocação pura e testada.
- Aceite: testes de colocação, giro, remoção e recusa de posição inválida; pedido com `m:1`.

### Bloco 4 — validação e publicação
- [validador] `npm test`, servidor local, capturas 390 px e 1280 px das telas principais.
- [Gemini `imagem`] análise das capturas.
- [Claude] leitura do diff, commit (desenho + plano + código), push, conferência do GitHub Pages.
