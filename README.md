# Catálogo Artlumi

## Para humanos

Catálogo estático da Artlumi. A letra de nascimento pode ser personalizada e enviada pelo WhatsApp. A prévia é ilustrativa; a produção confere o arquivo final. Sem pagamento no site.

Para rodar localmente, na raiz: `python3 -m http.server 8000`. Abra `http://localhost:8000/`.

## Para agentes

O contrato entre exportador e site está em `assets/letra/layout.json` e documentado em `docs/2026-12-16-catalogo-design.md`. O fixture atual contém só a letra S. Para atualizar a geometria, rode o exportador `artlumi-studio/produtos/letra-em-pe/source/exportar.py` no repositório `artlumi-studio` e substitua `assets/letra/layout.json` pelo arquivo exportado. Preserve a versão e o contrato; o site lê apenas o JSON.

Rode `npm test` para os módulos puros. `LN1-` contém JSON UTF-8 compacto em base64url sem padding.

As bibliotecas locais de prévia 3D devem ficar em `assets/vendor/`: `three.module.js`, `three.core.js`, `OrbitControls.js`, `opentype.min.js` e suas licenças. Após copiar os arquivos, defina `three` e `opentype` como `true` em `assets/vendor/manifest.json`. Sem eles, a página mostra uma prévia 2D ilustrativa. As fontes OFL estão em `assets/fonts/`.

Para publicar: configure GitHub Pages na branch principal, pasta raiz; publique os arquivos estáticos. `CNAME` define `catalog.artlumi.com.br` e `.nojekyll` evita processamento Jekyll. Atualize os parâmetros `?v=` ao mudar CSS ou JS.
