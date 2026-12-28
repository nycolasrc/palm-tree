# Palm Tree · Plano de desempenho e continuidade entre IAs

**Estado atual — v0.19.4.1.** Virtualização de nós simples implementada após os [ensaios da v0.19.4](CARGA-0194.md). Veja o [comparativo](DESEMPENHO.md#v01941--virtualização-de-nós) e a última passagem de sessão. A v0.19.5 aguarda aprovação.

## Comece aqui ao assumir o projeto

1. Confira a última revisão de [main](https://github.com/nycolasrc/palm-tree/tree/main) e as mudanças locais. Preserve trabalho em andamento. Leia [AGENTS.md](../AGENTS.md), [README](../README.md), [roadmap geral](ROADMAP.md) e o registro no fim deste arquivo. Compare com os commits posteriores à última medição.
2. Identifique o pedido vigente. Uma análise ou sugestão termina com o plano. Para implementar, registre a etapa autorizada pelo usuário. Se a autorização estiver ambígua, confirme o escopo. Pare ao concluir cada versão.
3. Trabalhe com perfil de teste isolado e dados sintéticos. Para reproduzir uma Tree real, use uma cópia autorizada com backup restaurável. Nunca publique dados pessoais, anexos ou conteúdo dessa Tree.
4. Registre a medição inicial antes de editar. Faça uma alteração por vez e repita o mesmo cenário. Se o código já mudou, siga os nomes das funções e confirme as hipóteses no perfil atual.

O Palm Tree é um quadro infinito local. Uma Tree reúne nós, conexões, desenhos, imagens, textos, grupos, camadas, Frames, planilhas, gráficos e Folhas. Frames organizam objetos. Folhas delimitam áreas para exportar e apresentar. Ambos devem coexistir. Preserve o tema escuro, Poppins, controles compactos, atalhos e transições discretas. Mantenha edição offline, compatibilidade JSON, biblioteca IndexedDB, anexos, recuperação automática e desfazer/refazer.

## Por que começar pela câmera

Consulte também o [guia do monitor de desempenho](DESEMPENHO.md).

Na [auditoria de b02feb1](Auditoria-Palm-Tree.md), o Chromium 156 sem interface gráfica rodou a 1280 × 800 com cota de 2 CPUs e 8 GiB. Cada linha inclui conexões, traços e imagens além dos nós.

| Nós | Abertura após iniciar loadState | Navegação | Mediana de applyTransform | Mediana de writeDraft |
|---:|---:|---:|---:|---:|
| 20 | 90 ms | 49 FPS | 9,8 ms | 22,1 ms |
| 120 | 284 ms | 20 FPS | 35,5 ms | 73,1 ms |
| 400 | 495 ms | 8 FPS | 119,6 ms | 129,9 ms |

A abertura exclui a leitura do banco. O tempo de salvamento inclui espera assíncrona. Para saber quanto a interface trava, medir separadamente o trabalho síncrono. O cenário de 400 inclui 380 conexões, 400 traços de 90 pontos e quatro imagens com a mesma origem.

Os [24 ensaios complementares em CSV](Medicoes-Palm-Tree.csv) usam outro protocolo. Com 400 nós e imagens havia 9.116 elementos DOM, mesmo com 370 nós marcados fora da tela. Por passo, recalcular estilos custou 110,1 ms e calcular o layout custou 0,6 ms. A 60 FPS há cerca de 16,7 ms para o quadro inteiro.

- Evitar reescrever o percentual idêntico elevou a navegação de 8–9 para 58–62 FPS em ensaios temporários. No zoom combinado, atualizar o texto existente melhorou de 7 para 19 FPS. Testar ambos os movimentos separadamente.
- Sem imagens, desabilitar em conjunto regras globais com `body:has` elevou a navegação de 9 para 48 FPS e o arraste de 4 para 25 FPS. Alterações isoladas não explicaram todo o ganho. Preservar o comportamento de cada menu ao substituir as regras.
- Esses experimentos foram temporários. Os ganhos não se somam. O teste original está no repositório. Para repetir as variantes será preciso instrumentar o navegador novamente.

Não houve comparação com um cliente desktop. Um launcher que reutilize a mesma interface pode manter o custo de estilos e SVG. Só decidir sobre outra tecnologia depois de medir o que sobra após as correções.

## Etapa 1 · v0.19.1 · Navegar e arrastar

**Prioridade máxima.** Começar com um teste permanente e uma correção pequena no indicador de zoom. Medir novamente antes de ampliar a intervenção.

- [x] **1A — referência reproduzível.** Preservar o ensaio original de [tests/performance.mjs](../tests/performance.mjs) com 30 deslocamentos de 18 px e sete salvamentos. Acrescentar casos separados com entrada real via Playwright para deslocar, usar a roda com foco no cursor, arrastar um nó conectado e mover um grupo. Fixar posições e semente. Registrar FPS, p95 do intervalo entre quadros, tarefas acima de 50 ms, estilos, layout, DOM e memória JS.
- [x] **1B — percentual.** Em `app.js`, localizar `applyTransform`. Comparar o percentual já formatado com o exibido. Se for igual, não alterar o texto. Se mudar, atualizar o nó de texto existente, tratando o primeiro uso sem remover ícones. Continuar aplicando a câmera com precisão fracionária. Verificar zoom mínimo, máximo, recenter e abertura de uma Tree.
- [x] **1C — menus.** Inventariar `body:has` em `tables.css` e `style.css`, incluindo `#width-menu:popover-open`. Mover estado para o contêiner afetado quando possível. Sincronizar pelo evento de abertura e fechamento. Testar Esc, clique externo, teclado, troca de seleção, tabela filtrada, formato numérico e largura. Verificar foco, posição e ausência de barras de rolagem indevidas.
- [x] **1D — gestos.** Se persistirem atualizações redundantes, acumular deslocamentos e aplicar uma vez por `requestAnimationFrame`. Ler medidas antes de escrever estilos. Aplicar a última posição ao soltar, cancelar trabalho pendente ao trocar de Tree e preservar um passo de histórico por gesto. Em `precision.js`, medir `guideTargets` e `smartMove`. Em `organize.js`, medir `syncFrames`. Reutilizar alvos durante o gesto e invalidar ao mudar geometria, camada ou visibilidade.
- [x] **1E — conexões.** Verificar reconstrução do SVG em `renderWires` e no arraste em `app.js`. Indexar conexões por extremidade e ID. Atualizar caminho, área clicável, rótulo e setas juntos. Recalcular rotas automáticas que cruzem a posição antiga ou nova de um obstáculo, inclusive sem vínculo direto. Manter reconstrução integral para carga, restauração e invalidação incerta.

**Aceite proposto** — em 400 nós, buscar pelo menos 50 FPS e p95 até 33 ms no deslocamento. Zoom e arraste devem melhorar frente à referência, sem saltos ou perda do último movimento. Comparar portas rotacionadas, guias, grupos, recortes e histórico com a renderização integral. Se uma intervenção não ajudar, registrar a medição e retirar a complexidade sem benefício.

## Etapa 2 · v0.19.2 · Reduzir o custo fora da tela

**Entrada** — repetir o perfil após a etapa 1. Se os custos não crescerem com objetos invisíveis, adiar a virtualização e documentar a evidência.

- [x] Mapear em `performance.js` a visibilidade e o cache de traços já existentes. Localizar dependências de medidas DOM para seleção, portas, guias, busca e exportação. Extrair limites em coordenadas do quadro, incluindo rotação, espessura e recortes.
- [x] Comparar consulta linear com índice espacial em grade. Atualizar apenas objetos alterados. Consultar a câmera com margem de segurança e incluir fios que atravessam a tela mesmo com pontas invisíveis.
- [x] Começar por um tipo de objeto. Manter montados os itens em edição, foco, seleção e arraste. Preservar ordem das camadas, identidade, texto em composição e posição do cursor. Remontar antes de focar um resultado de busca ou navegar por portal.
- [ ] Opcional, adiado após as medições — simplificar detalhes no zoom distante com limites distintos para entrar e sair do modo simplificado. Limitar caches por bytes e liberar recursos ao fechar a Tree. Nunca substituir imagens originais por miniaturas no salvamento.
- [x] Em `pages-ui.js` e `export.js`, validar exportação completa independentemente da câmera. Comparar PNG, PDF, SVG e HTML com elementos fora da tela, Folhas sobrepostas e apresentações.

**Aceite proposto** — mantendo a região visível fixa, medir DOM e tempo por quadro ao passar de 400 para 1.000 e 5.000 nós. A quantidade de elementos montados do tipo virtualizado deve acompanhar a área visível. Percorrer a Tree nos dois sentidos sem desaparecimentos. Se houver divergência, voltar à montagem integral desse tipo.

## Etapa 3 · v0.19.3 entregue · Salvar e recalcular sem interromper a edição

- [x] Medir separadamente `_snapshotNow` e `scheduleDraft` em `app.js`, serialização em `library.js/writeDraft`, escrita IndexedDB e atualização de miniaturas. Comparar textos, imagens repetidas e imagens únicas. Contar snapshots por gesto.
- [x] Detectar mudanças por revisão antes de serializar. Cobrir todos os tipos de mutação, inclusive desfazer/refazer. Preservar o cache de `src/storage/assets.ts`. Só adotar gravação incremental com restauração integral comprovada e caminho de leitura para documentos antigos.
- [x] Serializar escritas por Tree. Confirmar a revisão apenas depois da transação concluída. Uma conclusão atrasada não pode apagar alterações mais novas. Testar duas abas, falha de quota, fechamento durante gravação, recarga e restauração do último estado confirmado.
- [x] Medir `Sheets.refreshLinks` em `tables.js` e atualizações em `charts.js`. Rastrear dependências entre células, regras condicionais, gráficos, textos e nós. Recalcular por tabela afetada, incluindo as dependências transitivas. Testar renomeação, ciclos, filtros, colagem em massa e referências cruzadas. Comparar com recálculo completo.
- [x] Considerar Web Worker só para trabalho puro cujo custo supere a transferência. Identificar mensagens por Tree e revisão, descartar respostas antigas e oferecer execução local em caso de falha.

A [medição](DESEMPENHO.md#v0193--salvamento-e-recálculo) cobre captura, preparação e transação. A atualização incremental reaproveita dados de imagens e capturas da câmera. O registro da Tree ainda é escrito por inteiro. O custo observado após as mudanças não justificou um Worker.

**Critério de aceite** — reduzir o p95 de bloqueio da interface durante salvamento e edição. Reabrir e comparar conteúdo, IDs, referências e anexos após cada cenário. Qualquer perda de dados bloqueia a publicação. Preservar o caminho anterior de gravação até validar a recuperação.

## Etapa 4 · v0.19.4 na Cloud · Validar escala e decidir os próximos passos

| Carga | Meta exploratória de navegação | Situação |
|---|---|---|
| 20 a 400 nós mistos | próximo de 60 FPS | medido na Cloud |
| 1.000 mistos | 45–60 FPS | medido na Cloud |
| 5.000 mistos | 30–60 FPS | medido na Cloud |
| 10.000 mistos | pelo menos 30 FPS | medido na Cloud |

- [x] Aumentar a carga gradualmente. Comparar quadro espalhado e quadro denso, imagens distintas, planilhas com fórmulas, gráficos, desenhos, grupos e Folhas. Registrar a composição exata e interromper se houver risco de esgotamento de memória.
- [x] Executar uma sessão de 30 minutos alternando edição, zoom, apresentações, troca de Trees e recuperação. Medir a cada cinco minutos. Comparar memória após fechar e reabrir. O heap JS não inclui toda a memória nativa, gráfica ou de imagens.
- [ ] Repetir em máquina física com aceleração gráfica documentada. Relatar diferenças frente à Cloud. Se indisponível, marcar como pendente. Registrar limites práticos por tipo de conteúdo.
- [x] Publicar comparativo por cenário com revisão, ambiente, amostras, resultados e gargalo restante. Propor pesquisa de Canvas/WebGL apenas se pintura ou composição continuarem dominantes. Preservar edição acessível, seleção, exportação e compatibilidade.

**Aceite** — resultados reproduzíveis, falhas e limites documentados. Metas são critérios de investigação, sem promessa de capacidade em qualquer computador. Solicitar decisão do responsável sobre pendências antes de encerrar a frente.

## Como validar cada entrega

Usar a versão de Node indicada em `package.json` e um perfil de navegador descartável. Na raiz do projeto, com Chromium do Playwright instalado, executar em sequência.

```sh
npm ci
npm run build
npm test
npm run test:e2e
npx vite preview --host 127.0.0.1 --port 4174 --strictPort
```

Com o servidor ativo, executar em outro terminal.

```sh
PALM_URL=http://127.0.0.1:4174 npm run test:perf
```

1. Fazer um aquecimento e cinco execuções por revisão na mesma máquina, sem outros testes simultâneos. Comparar medianas e guardar as amostras. Para p95, ordenar os intervalos entre quadros de cada execução e registrar o percentil 95. Não misturar ensaios com instrumentação diferente.
2. Investigar piora superior a 10% em abertura, tempo de quadro ou salvamento repetindo a medição. Separar variação do ambiente de regressão confirmada. Se confirmada, isolar e reverter a mudança responsável antes da entrega.
3. Revisar em `tests/e2e` os casos de editor, precisão, vetores, Folhas, biblioteca, tabelas e gráficos. Acrescentar um teste para cada falha reproduzida. Conferir teclado, mouse, zoom, modo offline e reabertura de JSON antigo.
4. Atualizar README, roadmap e registro abaixo. Publicar somente o escopo aprovado no GitHub, confirmar o SHA em main e fornecer prévia verificada da revisão entregue. Informar testes pendentes e aguardar aprovação da próxima versão.

## Continuidade do produto

Depois desta frente, confirmar a ordem do [roadmap geral](ROADMAP.md). A v0.19.5 prevê blocos, documentos, propriedades e bancos de dados. A v0.20 trata de modularização, TypeScript, formato .palmtree, anexos e segurança. Pesquisa de GPU depende de evidência. O cliente instalável, launcher, atualização e operação offline completa ficam para a v1.0. A v0.18, o minimapa e o Kanban seguem adiados.

## Registro de passagem entre sessões

**Ponto de partida histórico** — [código auditado](https://github.com/nycolasrc/palm-tree/tree/b02feb1f562ad707fc1ab7eda02835436a20b788). Última ação realizada foi documentar a auditoria. Falta aprovação para iniciar 1A. Depois da aprovação, confirmar main e reproduzir o ensaio original antes de alterar o indicador de zoom.

Acrescente uma entrada por sessão, mantendo as anteriores. Marque uma caixa apenas com evidência de conclusão.

| Campo | Preencher ao encerrar |
|---|---|
| Data, versão e autorização | Pedido aprovado e limites de escopo |
| Base e entrega | SHA inicial, commit publicado e link da prévia |
| Trabalho realizado | Itens concluídos, arquivos e decisões justificadas |
| Evidência | Ambiente, comandos, antes/depois, falhas e testes omitidos |
| Riscos | Compatibilidade, dados afetados e como desfazer a mudança |
| Próxima ação | Primeira tarefa pendente, bloqueio e aprovação necessária |

### Mensagem para iniciar outra conversa

> Continue o Palm Tree a partir da última main de nycolasrc/palm-tree. Leia AGENTS.md, README.md, docs/ROADMAP.md e docs/PLANO-DESEMPENHO.md, inclusive o último registro de passagem. Confira o que já existe no código e resuma a próxima ação pendente. Não presuma autorização para implementar uma versão. Preserve os dados locais e compare as medições antes e depois de cada alteração aprovada.

### 28/12/2026 · v0.19.1 · Navegação e conexões

O responsável autorizou a etapa 1, de 1A a 1E. Base a9e07fb, [implementação 3de81a4](https://github.com/nycolasrc/palm-tree/commit/3de81a4991e06bb15db746467f8a2162c2564996), [prévia privada](https://ca07df8cc3948191bf4963368d5c88e2--3000--preview.chatgpt.site/).

- app.js, organize.js e precision.js preservam a âncora da câmera, os alvos das guias por gesto e os grupos SVG. O cálculo de rotas inteligentes é conservador para cobrir a posição anterior e a nova de obstáculos. Menus de largura e números usam estado local. pages-ui.js isola a saída da tela cheia por apresentação.
- [Protocolo, resultados e limites](DESEMPENHO.md) e [amostras](Medicoes-0191.csv). Em 400 nós, mediana de 53 FPS e p95 de 17 ms no deslocamento. O zoom ainda apresenta tarefas longas. Sem alteração no formato das Trees.
- npm ci com cache no workspace, npm run build e npm test concluídos, com 18 testes unitários aprovados. A primeira rodada Playwright teve 184 aprovações e uma falha ao reabrir slides com Shift+F5. Após correção, três repetições isoladas e os 15 testes finais de Folhas e navegação passaram, incluindo o novo teste de movimentos no mesmo quadro. A suíte inteira não foi repetida após esse ajuste. Prévia verificada com Chromium na porta 3000.
- Se necessário, reverter o commit de implementação e recompilar. A próxima ação proposta é obter aprovação para a v0.19.2 e então medir DOM e tempo de quadro com área visível fixa. Não iniciar salvamento incremental nesta etapa.

### 28/12/2026 · v0.19.2 · Virtualização por região

O responsável aprovou a etapa seguinte à v0.19.1. Base 76bbc66, [implementação d9c68c7](https://github.com/nycolasrc/palm-tree/commit/d9c68c794307923758ff91b7307716d26d432b64), [prévia privada](https://ca07df8cc3948191bf4963368d5c88e2--3000--preview.chatgpt.site/).

- performance.js mantém uma grade para fios e usa o observador dos nós para ativar controles. app.js mantém a ordem, as portas e os objetos selecionados. precision.js e pages-ui.js usam os limites medidos antes de desligar o SVG. O cache de traços existente não mudou.
- Em 5.000 nós a mediana caiu de 48,05 para 20,83 ms por quadro. A contagem total do DOM ainda cresce com o texto. Fios e controles montados permaneceram constantes nas três cargas. [Protocolo](DESEMPENHO.md#v0192--virtualização) e [30 amostras](Medicoes-0192.csv).
- npm ci, npm run build, npm test (18 aprovados), npm run test:e2e (190 aprovados), test:navigation e test:viewport. Os quatro testes de viewport também passaram no servidor da prévia. PNG, PDF, SVG e HTML foram comparados byte a byte com a câmera próxima e distante.
- Não foi necessário simplificar o zoom. Os elementos especializados e os textos permanecem conectados. Grupos SVG fora da tela permanecem em memória até a reconstrução ou troca de Tree. Sem migração de dados. Para reverter, desfazer o commit de implementação e recompilar.
- Aguardar aprovação da v0.19.3. Começar medindo captura, serialização e IndexedDB separadamente. Manter os dados de teste sintéticos.

### 28/12/2026 · v0.19.3 · Salvamento e recálculo

- Etapa autorizada pelo responsável. Base 8cee558, implementação 71ed145. Duas séries de cinco medições por revisão, [dados e metodologia](DESEMPENHO.md#v0193--salvamento-e-recálculo). Em 400 nós com oito imagens repetidas, p95 síncrono de 23,2 para 1,3 ms. Texto puro com tempo total mediano estável em 1,4 ms.
- npm ci, build, 19 testes unitários e 195 de navegador passaram. Prévia privada na porta 3000 verificada. A fila protege a revisão confirmada e a recuperação identifica a gravação em curso. A simulação de recarga cobre uma transação já concluída com confirmação atrasada. Fechar o processo à força ainda pode perder edições pendentes.
- Banco sem migração. Para reverter, desfazer 71ed145 e recompilar. A atualização por tabela ainda compara o conteúdo de todas as tabelas. A medição de pico de memória fica para o ensaio de carga.
- Aguardar aprovação explícita da v0.19.4 antes de começar os testes de estresse.

### Complemento da v0.19.3 · Imagens em lote

O seletor e o arraste de arquivos locais usam `insertBoardImages` em `app.js`. A leitura é sequencial, com uma captura de histórico e uma solicitação de salvamento por lote. Na v0.19.4, comparar a entrada de imagens distintas com a de cópias repetidas, medindo tempo até a seleção, gravação, uso de memória e reabertura. Ver resultados abaixo.

### v0.19.4 · Validação de escala

- Autorizada após a importação múltipla. Base 89d7bbe. Os testes estão em `tests/load-tools.mjs`, `tests/session.mjs` e `tests/stress.mjs`. [Resultado, dados brutos e reprodução](CARGA-0194.md).
- Compilação, 19 testes unitários e 198 de navegador aprovados. Sessão com 121 ciclos de edição, apresentação e troca de Trees, incluindo sete verificações após recarregar. Prévia privada conferida na porta 3000.
- Pendente a comparação em equipamento físico. As metas de fluidez não foram atingidas em todos os cenários. A remoção experimental de nós distantes não está ativa no editor. Reverter o commit de testes não exige migração de dados.
- Próxima decisão do responsável — priorizar um protótipo de montagem seletiva dos nós ou seguir para os blocos da v0.19.5. Para o protótipo, começar com limites geométricos independentes do DOM e repetir o teste com deslocamento em dois eixos. Aguardar aprovação.

### v0.19.4.1 · Virtualização de nós simples

- Aprovada após os ensaios da revisão ab76f69. Identificação pública v0.19.4.1, representada por 0.19.4+1 nos metadados npm para manter três campos numéricos.
- Em `performance.js`, `nodeViewport` indexa limites rotacionados e retém elementos desconectados com marcadores de ordem. Em `app.js`, a câmera, a seleção, a carga da Tree e a exportação usam esse índice. Em `organize.js`, `localRect` consulta medidas em cache. Em `pages-ui.js`, mover Folhas e remover recortes alcança também os nós distantes.
- Ao adicionar novos tipos de nó, verificar elegibilidade em `track`. Operações em massa que alterem elementos fora da tela devem usar `nodeViewport.element`. Para focar um nó, selecioná-lo antes. Ao alterar geometria, atualizar o índice via `refreshWireGeometry` ou `renderWires`. Evitar exigir um elemento conectado para calcular portas ou guias.
- Testes em `nodes1941.spec.ts` e `viewport192.spec.ts`. Conferir também o [comparativo](DESEMPENHO.md#v01941--virtualização-de-nós). O diagnóstico antigo PALM_PROBE só considera os elementos ainda conectados. Para reproduzir o estudo original de remoção, usar ab76f69.
- Não houve migração de dados. Em caso de regressão, reverter o commit e recompilar. Pendências de medição incluem hardware físico, uso de memória em sessões prolongadas desta revisão e Trees dominadas por tabelas, gráficos e desenhos. O ensaio de 30 minutos anterior pertence à v0.19.4.
- Aguardar aprovação para iniciar a v0.19.5. A próxima IA deve conferir a main e o escopo de blocos e documentos antes de implementar.
- Correção após a comparação vertical — em Trees com até 1.536 cartões elegíveis, manter todos conectados quando pelo menos 40% estiverem na área ampliada. Voltar à montagem seletiva abaixo de 25%. O teste da mudança de densidade está em `nodes1941.spec.ts`.
- Validação — 202 testes de navegador na primeira bateria. Depois dos ajustes de recorte e densidade, repetidos os 19 testes unitários e os 17 de navegador de desempenho, navegação e virtualização, incluindo os dois casos adicionais.
