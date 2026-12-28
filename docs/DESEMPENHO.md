# Desempenho · v0.12

Abra **Mais opções → Desempenho**. A preferência fica no navegador. O monitor começa desligado e interrompe a amostragem ao fechar. Os números são locais e não são enviados a nenhum serviço.

- FPS mede a frequência de callbacks de animação no último segundo. Uma aba em segundo plano pode ser limitada pelo navegador.
- Objetos soma nós (incluindo formas e textos), imagens e traços. As conexões e os pontos dos desenhos aparecem em contadores separados. Incluem conteúdo fora da tela.
- Memória estimada soma dois bytes por unidade de texto do último JSON e quatro bytes por pixel das imagens carregadas. Não inclui DOM, histórico, buffers da GPU ou outras abas. Imagens repetidas podem compartilhar memória no navegador.
- Tree salva mede o tamanho em bytes do último JSON disponível, com imagens, sem o histórico. No modo temporário a última versão disponível pode estar desatualizada.
- Salvamento mede a última gravação automática concluída, da captura até a confirmação do IndexedDB. Renderização mede o trabalho síncrono da última atualização de câmera, incluindo grade e desenho. A composição posterior pelo navegador fica fora desse tempo.

## Como reproduzir

1. Execute o servidor estático na raiz do projeto. Com as dependências instaladas, rode `PALM_URL=http://127.0.0.1:8000 npm run test:perf` em outro terminal, ajustando a porta. A URL padrão é http://localhost:3000.
2. Para comparar versões, sirva cada uma em uma porta e use o mesmo script da v0.12 para ambas. O Playwright inicia perfis isolados, bloqueia recursos HTTPS externos e usa Chromium sem janela com 1280 × 800. Não abra outros testes em paralelo.
3. O roteiro cria 20, 120 e 400 nós em grade, uma linha por par de vizinhos na horizontal e um traço de 90 pontos por nó. Repete a mesma imagem PNG sintética de 512 × 512 a cada cem nós. O cenário mede reutilização de imagens, não uma coleção de fotografias diferentes.
4. A abertura mede a carga do estado já em memória até dois quadros de animação. A câmera se desloca em 30 passos de 18 pixels. O roteiro calcula a frequência média nesse percurso e a mediana do tempo síncrono dos passos. Em seguida mede a mediana de sete gravações de texto após o salvamento inicial.

## Resultados no Cloud

AMD EPYC 9V74, Chromium 156.0.8078.79. Medianas de três execuções de cada versão. Cada célula mostra v0.11 → v0.12.

| Nós / traços / imagens | Abertura (ms) | FPS | Câmera (ms) | Salvamento (ms) |
| --- | ---: | ---: | ---: | ---: |
| 20 / 20 / 1 | 102 → 94 | 61 → 61 | 4,3 → 1,5 | 15,6 → 5,7 |
| 120 / 120 / 2 | 173 → 148 | 33 → 55 | 15,1 → 1,8 | 23,5 → 11,2 |
| 400 / 400 / 4 | 374 → 289 | 13 → 54 | 45,5 → 1,9 | 57,1 → 25,2 |

A janela de 30 quadros é curta e a taxa arredondada pode superar ligeiramente 60. No cenário maior, a v0.12 variou de 54 a 56 FPS. O salvamento variou de 20,6 a 26,6 ms.

Esses tempos dependem do equipamento e da carga. O teste não mede inicialização a frio do navegador, atraso da caneta, tempo de resposta de todas as ferramentas ou velocidade de importação de JSON. O objetivo de 60 FPS contínuos ainda exige validação em dispositivos reais.

## Decisões de implementação

- Os elementos HTML e SVG distantes ficam invisíveis além de uma margem de 180 px. Permanecem no DOM para preservar medidas, seleção, busca e exportação. A interseção considera o grupo SVG inteiro, incluindo setas e rótulos.
- O desenho ignora traços fora do quadro e reutiliza o contorno de um traço concluído durante deslocamentos. Substitua o array de pontos ao transformar um desenho já concluído. As caches dependem dessa regra. O traço ativo e a exportação usam o caminho completo.
- O autosave mantém um registro de imagens por projeto, compartilhado com as versões retidas. Imagens idênticas usam a mesma referência. Os pixels são regravados se o conjunto ou sua ordem mudar. A gravação do registro e do documento usa uma transação com conferência da revisão. O restante do estado e o histórico ainda são gravados em conjunto.
- Projetos anteriores continuam legíveis. A separação ocorre no próximo salvamento com alterações. Operações da biblioteca podem gravar uma versão completa novamente. O JSON e o backup são autocontidos. Evite misturar versões do aplicativo em abas abertas no mesmo endereço.

## v0.19.1 · Navegação e conexões

Para comparar com a revisão a9e07fb, sirva as duas versões separadamente e execute o mesmo script da v0.19.1 apontando PALM_URL para cada servidor. Use um perfil vazio. O teste fecha a biblioteca e grava uma Tree sintética no perfil descartável.

```sh
PALM_URL=http://127.0.0.1:4174 npm run test:perf
PALM_URL=http://127.0.0.1:4174 npm run test:navigation
PROFILE_GESTURES=1 PALM_URL=http://127.0.0.1:4174 npm run test:navigation
```

O último comando instrumenta as funções de guias, Frames e conexões separadamente. Os tempos são inclusivos. Não some uma função ao tempo da função que a chamou. As medições de referência usam os dois primeiros comandos sem essa instrumentação.

### Resultados

[Dados das cinco execuções por revisão](Medicoes-0191.csv), após aquecimento. Chromium 156.0.8078.79 sem interface, 1280 × 800, AMD EPYC 9V45, cota de duas CPUs. A carga de 400 nós contém 380 conexões, 400 traços de 90 pontos e quatro imagens. O ensaio com mouse inclui ainda um grupo de dois nós. Os gestos seguem a mesma ordem e reposicionam a câmera antes de cada medição. Os valores abaixo são medianas. O p95 é calculado por execução sobre intervalos de requestAnimationFrame. FPS aqui mede a cadência de callbacks durante o gesto, não a latência de cada entrada.

| Ação | FPS antes → depois | p95 em ms | Tarefas acima de 50 ms | Tempo total de estilos em ms |
|---|---:|---:|---:|---:|
| Botão do meio | 15 → 53 | 83 → 17 | 31 → 1 | 1892 → 80 |
| Roda sobre ponto fixo | 12 → 33 | 183 → 67 | 32 → 10 | 3573 → 253 |
| Arraste de nó conectado | 15 → 60 | 133 → 17 | 31 → 0 | 3653 → 11 |
| Arraste de grupo | 16 → 60 | 133 → 17 | 30 → 0 | 3481 → 21 |

O teste original de 30 deslocamentos e sete gravações foi mantido. Com 400 nós, passou de 14 para 61 FPS. A abertura em memória passou de 325 para 190 ms, a execução de applyTransform de 61,4 para 1,2 ms e a mediana de gravação de 87,5 para 19,7 ms. A gravação inclui espera assíncrona e sofre influência do trabalho da interface. O formato de armazenamento não mudou.

### O que mudou

- O indicador de zoom conserva o nó de texto. Em uma execução intermediária, só essa mudança levou o deslocamento a 49 FPS. Com o estado dos menus restrito à barra de contexto e à camada SVG, atingiu 55 FPS e o zoom chegou a 37 FPS. Essas amostras isoladas não são medianas.
- A câmera calcula cada evento com precisão fracionária e agrupa a pintura antes do próximo quadro. O fim do arraste aplica a posição pendente. As guias reutilizam os alvos do gesto e preservam a origem ao invalidá-los.
- A renderização integral indexa as linhas por ID e por extremidade. Durante o arraste, a atualização local conserva os grupos SVG e seus ouvintes. Reavalia também todas as rotas inteligentes para incluir obstáculos sem conexão direta. As demais linhas permanecem intactas. Carga, desfazer, refazer e prévias de edição usam reconstrução integral.

### Limites

A roda ainda apresenta pausas. Há 9.121 elementos no DOM durante a navegação nas duas versões. A medição pontual de heap durante o zoom subiu de 63 para 85 MB sem forçar coleta de lixo. Isso merece acompanhamento e não mede memória retida. A carga sintética usa conexões comuns. Trees com muitas rotas inteligentes podem continuar caras. A próxima etapa proposta é medir a montagem de elementos fora da tela sem alterar o conteúdo exportado.

### Conferência instrumentada

Em uma execução separada na prévia final, cada arraste de 30 movimentos chamou guideTargets uma vez, smartMove e syncFrames 30 vezes, sem renderWires integral durante o movimento. Para nó e grupo, respectivamente, guideTargets somou 2,3 e 1,9 ms, smartMove somou 19,4 e 15,1 ms e syncFrames somou 11 e 55,4 ms. A leitura de heap varia com a coleta de lixo. Não use a execução instrumentada como amostra adicional da mediana. Os testes de desempenho precederam o ajuste de invalidação das guias em redimensionamentos e o reparo de tela cheia. Esta conferência já inclui ambos.

## v0.19.2 · Virtualização

Para reproduzir, sirva a revisão a testar e rode o mesmo script da v0.19.2 para as duas versões. Use um projeto de teste descartável. O Playwright cria um contexto vazio para cada tamanho e bloqueia recursos externos.

```sh
PALM_URL=http://127.0.0.1:3000 npm run test:viewport
```

### Comparação com 76bbc66

Chromium 156.0.8078.79 sem interface, 1280 × 800, AMD EPYC 9V45. Uma execução de aquecimento e cinco repetições alternadas por revisão. São 20 nós por linha, ligados horizontalmente, com a mesma região inicial e o mesmo zoom. Após dez quadros de estabilização, o teste desloca a câmera em passos de 18 px e retorna à origem, em 60 quadros. A tabela mostra as medianas dos tempos médios e do p95 por execução. Essa carga isola nós e fios. O teste de navegação com desenhos e imagens continua separado.

| Nós | Elementos no DOM antes → depois | Fios montados | Portas montadas | ms por quadro | p95 em ms |
|---:|---:|---:|---:|---:|---:|
| 400 | 9.039 → 3.567 | 380 → 36 | 1.600 → 120 | 16,67 → 16,67 | 17 → 17 |
| 1.000 | 20.349 → 5.967 | 950 → 36 | 4.000 → 120 | 16,67 → 16,67 | 17 → 17 |
| 5.000 | 95.749 → 21.967 | 4.750 → 36 | 20.000 → 120 | 48,05 → 20,83 | 67 → 33 |

Após o percurso, 300 consultas em grade e 300 consultas lineares usam as mesmas janelas. Com 5.000 nós, a mediana foi de 1,7 ms em grade e 13,6 ms linear para o lote. [Amostras completas](Medicoes-0192.csv).

### Funcionamento e limites

- A partir de 128 conexões visíveis nas camadas, uma grade de 512 unidades consulta a região da câmera mais 180 px de margem. A caixa do caminho inclui curvas, e a consulta acrescenta folga para largura, setas e rótulos. O recorte das Folhas continua separado, portanto uma conexão parcialmente recortada pode ser montada por precaução.
- O índice guarda fios muito longos em um conjunto separado e permite consulta linear para áreas muito grandes. Ao mover um objeto, só os caminhos modificados mudam de célula. O SVG de cada conexão distante fica desconectado e um comentário mantém sua posição na pilha. O caminho e sua geometria continuam disponíveis para seleção, guias, limites, apresentação e exportação.
- O observador de visibilidade desmonta os pontos de conexão e as alças de nós comuns distantes. Nós selecionados ou em edição mantêm os controles. Os campos de texto, os elementos especializados e as imagens permanecem montados. Os traços continuam usando o cache por vetor de pontos e a filtragem já existentes.
- Ainda há trabalho proporcional à Tree na abertura e na reconstrução integral do SVG. A contagem do DOM exclui objetos desconectados e não mede a memória total. A troca de Tree limpa o índice. Nenhuma alteração no formato salvo ou na qualidade dos anexos.

### Conferência com imagens e traços

No [teste misto](Comparativo-misto-0192.csv), as amostras 1 a 5 seguem o teste original após aquecimento. Com 400 nós a mediana de abertura caiu de 262 para 172 ms, a de salvamento de 23,8 para 22 ms e a cadência passou de 60 para 59 FPS. A sincronização da câmera tem custo adicional, de 1,2 para 1,5 ms em applyTransform.

Repetimos os cenários de 20 e 400 nós em ordem inversa de versões (amostras 6 a 10). Com 20 nós, a diferença inicial de 60 para 71 ms de abertura e 1,6 para 2 ms de salvamento não se confirmou. A repetição mediu 44 e 45 ms de abertura, 1,7 e 1,5 ms de salvamento. Com 400 nós, as duas versões registraram 61 FPS. O tempo interno de applyTransform passou de 1,3 para 1,5 ms, mantendo a cadência. Não houve alteração na rotina de salvamento.

## v0.19.3 · Salvamento e recálculo

Comparação com 8cee558 no Chromium 156.0.8078.79 do Cloud, AMD EPYC 9V45. Com o servidor local de cada revisão, execute `PALM_URL=http://127.0.0.1:4174 npm run test:saving` usando o script da v0.19.3 para ambas. Cada cenário abre um perfil descartável com 400 nós, altera um texto e solicita a gravação imediatamente, sem esperar o temporizador. São duas edições de aquecimento e 20 medidas. As imagens são oito PNGs de 384 × 384 gerados com semente fixa. Após cada cenário o script recarrega e exige igualdade do JSON completo.

Duas séries de cinco execuções por versão após aquecimento, alternando as versões e invertendo a ordem na segunda série. Medianas das dez execuções em ms. O p95 síncrono inclui a edição, o agendamento e a preparação até devolver o controle ao navegador. O total inclui a espera pela confirmação do IndexedDB.

| Conteúdo | p95 síncrono antes → depois | Total mediano antes → depois | Miniatura antes → depois |
| --- | ---: | ---: | ---: |
| Texto | 0,75 → 0,85 | 1,40 → 1,40 | 4,85 → 5,40 |
| Imagem repetida | 23,20 → 1,30 | 8,20 → 1,95 | 68,95 → 23,85 |
| Imagens diferentes | 24,45 → 1,30 | 8,90 → 1,85 | 102,80 → 102,20 |

Os [resultados por execução](salvamento-0193.json) trazem a miniatura e dois vetores, mediana e p95. A ordem é agendamento, captura, preparação do registro, transação, tempo síncrono, total e número de capturas. Houve uma captura por edição. A primeira série indicou possível regressão no texto e na miniatura com imagens diferentes. Na repetição, o p95 de texto passou de 0,7 para 0,6 ms e a miniatura com imagens diferentes de 105,9 para 98,9 ms. O ganho consistente foi no salvamento com imagens. Não há ganho demonstrado em texto puro. A miniatura de texto ficou cerca de meio milissegundo mais lenta.

A câmera pode reutilizar uma captura confirmada sem serializar novamente. A gravação explícita sempre lê o conteúdo vivo. A montagem em partes permite ao motor compartilhar strings de imagens, sem garantia de economia fixa de memória. A miniatura guarda até oito imagens de até um megapixel enquanto desenha. O banco de imagens só precisa ser regravado quando muda. O registro principal ainda inclui todo o JSON compacto e o histórico. Não há migração de esquema ou gravação por célula. A cópia de emergência depende da capacidade do sessionStorage na mesma aba.

Em `tests/e2e/saving193.spec.ts`, oito tabelas independentes alimentam oito gráficos. Sem edição foram zero redesenhos, com uma edição foi um e no recálculo completo foram oito. Os resumos dos gráficos coincidiram. Em uma execução, as três atualizações levaram 0,1 / 0,2 / 0,5 ms, sem a espera de 80 ms do temporizador. O teste também compara cadeias e ciclos de fórmulas com o recálculo completo. As dependências são por tabela. Uma alteração pode recalcular células e gráficos da mesma fonte mesmo fora do intervalo alterado. O detector ainda percorre as tabelas para comparar o conteúdo. Não se mediu o consumo máximo de memória nem a latência em hardware do usuário.

## v0.19.4 · Carga e estabilidade

O [relatório com amostras e instruções](CARGA-0194.md) reúne a navegação em 12 cenas, a sessão prolongada, os lotes de imagens, o perfil do Chromium e o experimento com nós distantes. O relatório separa as medições do editor atual das variantes de diagnóstico.

## v0.19.4.1 · Virtualização de nós

A partir de 128 nós simples, o editor usa uma grade espacial de 512 unidades e uma margem de 240 pixels na tela. Cada consulta considera a posição nos dois eixos, o zoom, a rotação e o tamanho medido do cartão. Os cartões fora da área deixam de participar do layout. O elemento é mantido em memória, incluindo os eventos e o conteúdo editável. Um marcador conserva sua posição em relação aos demais objetos.

Busca e seleção remontam o cartão. O foco e a seleção impedem sua retirada. Tabelas, gráficos, tarefas, portais, figuras e itens vinculados a células continuam montados. A exportação remonta temporariamente os nós da região solicitada, inclusive para Folhas e apresentações. A leitura do JSON, o armazenamento e o histórico mantêm os formatos anteriores.

### Comparação com a v0.19.4

Medianas de cinco percursos de 60 quadros após um aquecimento. O navegador foi Chromium 156.0.8078.79, Linux Cloud em AMD EPYC 9V74, 2 CPUs, 8 GiB, 1280 × 800, sem interface gráfica. Cada cenário usa a mesma composição de objetos da [v0.19.4](CARGA-0194.md). A observação de DOM conta elementos conectados, excluindo marcadores e elementos retidos fora da página. O p95 mede o intervalo entre quadros na horizontal em milissegundos. A coluna vertical em branco indica que esse teste foi reservado para as três maiores cargas.

| Nós | Cena | FPS horiz. anterior | FPS horiz. atual | p95 atual | FPS vert. atual | DOM anterior | DOM atual |
|---:|---|---:|---:|---:|---:|---:|---:|
| 20 | Espalhada | 60 | 55,4 | 16,8 | — | 1755 | 1755 |
| 20 | Densa | 60 | 54,5 | 16,8 | — | 1923 | 1923 |
| 120 | Espalhada | 60 | 59 | 16,7 | — | 2752 | 2752 |
| 120 | Densa | 60 | 60 | 16,7 | — | 3832 | 3832 |
| 400 | Espalhada | 60 | 59 | 16,7 | — | 3686 | 2282 |
| 400 | Densa | 50 | 48,7 | 33,3 | — | 8918 | 8918 |
| 1000 | Espalhada | 60 | 60 | 16,7 | 60 | 6320 | 2532 |
| 1000 | Densa | 42,4 | 45,6 | 33,4 | 34,3 | 11723 | 11723 |
| 5000 | Espalhada | 27,9 | 58,1 | 16,8 | 60 | 23730 | 4022 |
| 5000 | Densa | 20,2 | 45 | 33,4 | 24,2 | 29133 | 11141 |
| 10000 | Espalhada | 14,3 | 52,2 | 33,3 | 56,3 | 45470 | 5858 |
| 10000 | Densa | 13,3 | 31,9 | 66,6 | 24,3 | 50873 | 12977 |

Com 10 mil nós espalhados, o p95 horizontal caiu de 100,1 para 33,3 ms. Na cena densa caiu de 116,8 para 66,6 ms. Em cenas pequenas houve variação para baixo, inclusive abaixo de 128 nós, quando a montagem seletiva está inativa. Não há evidência de ganho em todas as cargas. A primeira abertura da Tree ainda cria os cartões para medir a geometria. Com 10 mil nós, o heap JavaScript após o percurso horizontal passou de aproximadamente 44 para 46 MiB. Reduzir o DOM conectado não libera todo o conteúdo da memória.

### Deslocamento vertical

Na grade densa, várias linhas de 20 cartões atravessam a margem durante o percurso vertical. É um teste diferente do horizontal, no qual o quadro denso já cabe quase inteiro na largura da janela.

| Nós | Cena | FPS anterior | FPS atual | p95 anterior · ms | p95 atual · ms |
|---:|---|---:|---:|---:|---:|
| 1000 | Espalhada | 53,7 | 60 | 16,7 | 16,8 |
| 1000 | Densa | 33 | 34,3 | 50 | 50 |
| 5000 | Espalhada | 35 | 60 | 33,4 | 16,8 |
| 5000 | Densa | 18,9 | 24,2 | 66,8 | 66,6 |
| 10000 | Espalhada | 17,2 | 56,3 | 99,9 | 16,8 |
| 10000 | Densa | 11,1 | 24,3 | 133,4 | 66,6 |

Com mil nós densos, as duas primeiras séries da montagem seletiva atingiram 28,8 e 27,1 FPS na vertical, frente a 33 FPS nas duas séries anteriores. Para reduzir a troca de cartões na margem, até 1.536 nós elegíveis o editor mantém todos conectados quando pelo menos 40% estão na região ampliada. A montagem seletiva volta abaixo de 25%. A diferença entre os limites evita alternâncias a cada pequeno movimento. Com essa regra, o cenário chegou a 34,3 FPS. As tabelas incorporam as repetições após o ajuste para os tamanhos afetados, 400 e 1.000 nós na horizontal e 1.000 na vertical. Os demais tamanhos foram medidos antes da regra adaptativa, fora da sua faixa de atuação.

O resultado de 60 FPS da experiência de remoção estática da v0.19.4 não se repetiu de forma constante com remontagem real. O quadro denso de 10 mil nós ainda ficou abaixo de 30 FPS na vertical. A próxima investigação pode medir o custo de recolocar linhas inteiras, incluindo portas, controles e conexões, sem comprometer foco ou edição.

### Reprodução

Com o servidor do [guia de carga](CARGA-0194.md) na porta 4174, executar separadamente os comandos abaixo. Para comparar na vertical, apontar PALM_URL também para um servidor com o editor da revisão ab76f69 e manter o script atual. A diferença entre os eixos é a direção do movimento de 18 px por quadro.

```sh
npm run --silent test:stress
PALM_COUNTS=1000,5000,10000 PALM_VERTICAL=1 npm run --silent test:stress
```

Amostras horizontais da [v0.19.4](carga-0194.jsonl) e da [v0.19.4.1](carga-01941.jsonl). Amostras verticais da [v0.19.4](vertical-0194.jsonl) e da [v0.19.4.1](vertical-01941.jsonl). A comparação em máquina física continua pendente.
