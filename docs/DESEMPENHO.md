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
