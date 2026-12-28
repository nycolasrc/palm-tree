# Palm Tree · Auditoria de desempenho

Versão 0.19.0, [main b02feb1](https://github.com/nycolasrc/palm-tree/tree/b02feb1f562ad707fc1ab7eda02835436a20b788). Auditoria de diagnóstico. As variantes experimentais existiram apenas em sessões temporárias. Nenhum arquivo do app, projeto do usuário ou branch foi alterado.

## Como foi medido

Chromium 156.0.8078.79 sem interface gráfica, Playwright, 1280 × 800, Linux Cloud com cota de 2 CPUs e 8 GiB de memória. Cada caso usa um contexto novo, sem rede externa, com a mesma distribuição de 20 colunas do teste do projeto. Não houve comparação com cliente desktop. O hardware, a aceleração gráfica e o conteúdo da Tree do usuário podem alterar os resultados.

## Teste original

Executado com node tests/performance.mjs sobre o build local. Abertura mede loadState até dois frames, sem a leitura do banco. Navegação usa 30 deslocamentos horizontais de 18 px. Render é a mediana do tempo síncrono de applyTransform. Salvar é a mediana de sete chamadas a writeDraft após mudar um texto, incluindo espera assíncrona. O tempo de salvamento inteiro não representa bloqueio da interface.

| Nós | Conexões | Traços de 90 pontos | Imagens | Abertura | FPS | Render | Salvar |
|---:|---:|---:|---:|---:|---:|---:|---:|
|20|19|20|1|90 ms|49|9,8 ms|22,1 ms|
|120|114|120|2|284 ms|20|35,5 ms|73,1 ms|
|400|380|400|4|495 ms|8|119,6 ms|129,9 ms|

As imagens usam a mesma fonte sintética PNG de 512 × 512. A contagem de nós não é a quantidade total de objetos.

## Rastreamento complementar

24 passos por sessão, medidos por requestAnimationFrame e contadores de Performance do Chromium. FPS é uma estimativa de cadência, não uma medição do monitor. O percentil 95 destaca os frames mais lentos. O heap JS após coleta de lixo exclui DOM nativo, imagens decodificadas e memória gráfica. Variações pequenas entre casos não permitem classificar otimizações.

- Com 400 nós mistos, 370 nós estavam marcados fora da tela. O documento ainda tinha 9.116 elementos. O navegador gastou em média 110,1 ms por passo recalculando estilos e 0,6 ms em layout. A meta de 60 FPS comporta cerca de 16,7 ms para o quadro inteiro.
- Mantendo só 400 nós, sem ligações, imagens ou traços, a navegação ficou em 10 FPS. Com 1.000 nós simples, caiu para 5 FPS. O heap JS dos casos mistos com 20, 120 e 400 nós foi de aproximadamente 6, 9 e 18 MiB. Isso não comprova nem descarta vazamento.
- O app já usa observadores de visibilidade, cache de traços e descarte de tinta fora da tela em performance.js. style.css usa visibility para ocultar elementos, preservando a geometria. Remover elementos indiscriminadamente pode quebrar conexões, medição e exportação.

## Intervenções avaliadas apenas na sessão de teste

1. Em app.js, applyTransform reatribui zoomLabel.textContent mesmo quando o percentual não muda. Em 400 nós mistos, duas execuções de controle deram 8 e 9 FPS. Evitando a reatribuição redundante, duas execuções deram 58 e 62 FPS. A mediana síncrona caiu para 1,5–1,7 ms. Em 1.000 nós simples o controle deu 5 FPS e o experimento chegou a 63 FPS.
2. Alterar o texto existente sem substituir seu nó DOM levou o teste de zoom combinado com deslocamento de 7 para 19 FPS em 400 nós com conexões e traços, sem imagens. O zoom ainda exige trabalho adicional. Ele muda a área visível e invalida caminhos de tinta dependentes da escala.
3. Sem as condições globais body:has das folhas de estilo externas, 400 nós com conexões e traços, sem imagens, passaram de 9 para 48 FPS no deslocamento e de 4 para 25 FPS ao arrastar um nó. O teste de arraste disparou eventos de mouse no nó n22, um por quadro. Desligar regras é apenas um teste de isolamento. Elas controlam menus que precisam continuar funcionando.

## Ordem recomendada para a correção

1. Em app.js perto da linha 127, atualizar o percentual só quando necessário e preservar o nó de texto. Verificar 100%, atalhos de zoom e centralização. Comparar deslocamento, zoom real e arraste separadamente.
2. Em tables.css e style.css, limitar os seletores globais ao componente de origem ou representar o estado dos menus por classes locais. Validar abertura e fechamento dos menus de largura, formatação numérica e seleção de tabela. A melhora combinada não deve ser atribuída a um seletor isolado.
3. Em app.js, linhas 950–1021 e 1314–1343, o arraste percorre as conexões e recria o grupo SVG inteiro. Atualizar primeiro os fios incidentes e os trajetos automáticos afetados, no máximo uma vez por quadro. Validar portas rotacionadas, recortes, camadas, grupos, histórico e restauração.
4. Em library.js, writeDraft serializa a Tree antes de detectar mudanças. app.js também solicita snapshots no início e fim de gestos. Comparar o custo de serialização com e sem imagens. Manter o cache de src/storage/assets.ts e preservar recuperação, histórico e proteção entre abas. Evitar recalcular gráficos e vínculos não afetados a cada scheduleDraft.
5. Se ainda necessário, avaliar níveis de detalhe e virtualização mantendo a geometria fora do DOM. Repetir em máquina física com uma cópia representativa e com muitas tabelas, gráficos, Folhas, imagens diferentes e operações contínuas. Esses cenários não foram medidos aqui.

## Leitura dos dados complementares

O CSV usa nomes de cenários do ensaio. O número inicial é a quantidade de nós. Sem sufixo há conexões e traços. img acrescenta imagens, plain usa apenas nós, nowire remove conexões, noink remove traços. zoom combina zoom e deslocamento, drag move um nó. keep evita atualizar um percentual idêntico, data altera o nó de texto. css indica testes temporários de seletores globais. A coluna ensaio diferencia a alteração de apenas duas regras de tabelas, a de todas as regras externas body:has e os controles individuais. Os tempos estão em milissegundos. Célula vazia significa que a métrica não foi coletada.
