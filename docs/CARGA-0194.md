# v0.19.4 · Testes de carga e estabilidade

A entrega inclui os testes, as amostras e a investigação dos gargalos. O editor manteve o comportamento da [revisão 89d7bbe](https://github.com/nycolasrc/palm-tree/tree/89d7bbeb167aea487634294f13fad9c2941a85fa). Os experimentos de remoção de elementos só existem no teste. A comparação em hardware físico permanece pendente.

## Quanto cabe no quadro

| Nós | Espalhada · FPS | Densa · FPS | Espalhada · p95 ms | Densa · p95 ms |
|---|---|---|---|---|
| 20 | 60 | 60 | 16,7 | 16,8 |
| 120 | 60 | 60 | 16,7 | 16,7 |
| 400 | 60 | 50 | 16,7 | 33,4 |
| 1000 | 60 | 42,4 | 16,7 | 33,4 |
| 5000 | 27,9 | 20,2 | 50,1 | 83,3 |
| 10000 | 14,3 | 13,3 | 100,1 | 116,8 |

O FPS representa a cadência dos callbacks de animação. O p95 é o intervalo em milissegundos abaixo do qual ficam 95% dos quadros. São medianas de cinco percursos por perfil. A meta exploratória era chegar perto de 60 FPS até 400 nós, 45–60 com mil e pelo menos 30 com 5 e 10 mil nós. Uma Tree real pode ter custo muito diferente. A cena densa concentra e sobrepõe conteúdo de propósito.

As 12 cenas foram salvas e reabertas com sucesso. Com mil nós, a cena espalhada chegou a 60 FPS e a densa ficou abaixo de 45 FPS. A partir de 5 mil nós, ambas ficaram abaixo de 30 FPS. Com 10 mil, mesmo a cena espalhada manteve 45.470 elementos no DOM. O p95 de 100,1 ms nesse caso ajuda a explicar os saltos percebidos durante a navegação. Esses números descrevem esta carga sintética na Cloud. Não estabelecem um limite de arquivos ou de objetos para o aplicativo.

## Por que os nós distantes ainda pesam

A v0.19.2 já limita as conexões e os controles montados na página. Os próprios elementos dos nós ainda existem no DOM, inclusive quando a câmera está longe. Em [um diagnóstico separado](diagnostico-0194.jsonl), mantivemos o mesmo deslocamento horizontal com 10 mil nós e alteramos apenas o tratamento de nós com coordenada Y acima de 1.600. Eles permanecem fora da tela por todo o percurso.

| Situação cumulativa | Espalhada · FPS | Densa · FPS |
|---|---:|---:|
| Editor original | 14,3 | 13,1 |
| Suspender a observação de visibilidade dos nós distantes | 25,0 | 18,1 |
| Remover também os elementos desses nós do DOM | 60,0 | 37,9 |

Foram afetados 9.780 nós na primeira cena e 9.220 na segunda. Cada fase teve um aquecimento e cinco medições, na ordem acima. As Trees do teste foram descartadas. O teste não remonta os nós. A variante de diagnóstico perderia conteúdo ao mover a câmera para outras regiões se fosse aplicada diretamente ao editor.

O [rastreamento do Chromium](perfil-0194.jsonl) também encontrou custo maior de preparação de camadas de renderização na cena densa. Com 10 mil nós, o evento Layerize consumiu em média 1,22 ms por quadro na cena espalhada e 7,62 ms na densa. O layout consumiu 7,26 e 6,14 ms, respectivamente. São durações de eventos completos de uma passagem instrumentada. Eventos podem se sobrepor entre tarefas e threads. Os diagnósticos ocorreram durante a sessão de estabilidade e não entram nas medianas principais.

**Decisão recomendada** — testar primeiro a montagem seletiva dos nós, com geometria em coordenadas do quadro e um índice espacial. A evidência ainda não justifica migrar o editor para GPU ou antecipar o launcher. Manter as opções de produto da v0.19.5 separadas dessa decisão.

1. Prototipar com nós simples e margem de pré-carregamento. Preservar foco, edição, seleção, arraste e navegação por teclado. Medir tempo de remontagem ao saltar para outra região.
2. Garantir busca, portais, guias, rotação, limites de grupos, recortes e fios que atravessam a área visível. Comparar exportações completas em PNG, PDF, SVG e HTML.
3. Repetir o ensaio com movimentos horizontais e verticais, zoom distante e troca de Trees. Exigir o mesmo conteúdo salvo, restauração íntegra e histórico correto. Só então decidir sobre outros tipos de objetos.

## Sessão prolongada

| Minutos | Ciclos | Antes · MiB | Tree reaberta · MiB | Editor recarregado · MiB |
|---|---|---|---|---|
| 0,02 | 1 | 3,71 | 3,73 | 2,64 |
| 5,03 | 21 | 3,68 | 3,66 | 2,68 |
| 10,02 | 41 | 3,7 | 3,68 | 2,69 |
| 15,02 | 61 | 3,73 | 3,69 | 2,77 |
| 20,02 | 81 | 3,76 | 3,73 | 2,77 |
| 25,02 | 101 | 3,78 | 3,74 | 2,82 |
| 30,03 | 121 | 3,81 | 3,77 | 2,8 |

Foram 121 ciclos em 30,03 minutos, sem divergência na edição verificada. O heap após reabertura variou de 3,66 a 3,77 MiB. A suíte funcional e os ensaios preliminares compartilharam a máquina durante parte da sessão.

A sessão usou 100 nós, duas Folhas e uma apresentação. A cada ciclo, alterou o texto de um nó e a câmera, confirmou a gravação, abriu a prévia da apresentação, avançou, saiu, alternou entre duas Trees locais e verificou o texto recuperado. A cada cinco minutos também recarregou a página e conferiu a última edição. O intervalo planejado foi de 15 segundos por ciclo. Ver [registro completo](sessao-0194.jsonl).

As medições de heap JS foram feitas depois de solicitar coleta de lixo. Elas excluem memória nativa, texturas e imagens decodificadas. As recargas periódicas reiniciam o contexto da página. Este teste avalia restauração e uso repetido, sem excluir vazamentos em uma aba que nunca é recarregada. O cenário não simula desligamento físico ou falha de disco.

## Imagens em lote

| Imagens | Seleção · ms | Gravação · ms | Reabrir · ms | Heap reaberto · MiB |
|---|---|---|---|---|
| Repetidas | 89 | 29 | 626 | 21,17 |
| Distintas | 259 | 69 | 964 | 29,5 |

Cada ensaio importa 12 PNGs de 384 × 384 com pixels pseudoaleatórios de semente 7, pela mesma rotina do seletor. A leitura termina quando o lote está selecionado. A gravação termina com a confirmação de writeDraft. Reabrir inclui recarregar o editor e fechar a biblioteca. O teste confere a quantidade de arquivos e de origens distintas após a reabertura. Foram usadas cinco amostras após aquecimento, com perfis novos. Os tempos não incluem a geração das imagens. O heap de reabertura não é uma estimativa do tamanho do backup.

## Reproduzir

Ambiente Cloud Linux, AMD EPYC 9V74, cota de 2 CPUs, 8 GiB, Node 24.22.3, Chromium 156.0.8078.79 sem interface gráfica, 1280 × 800. Todos os perfis foram descartáveis. A bateria de navegação principal foi executada separadamente da sessão longa e da suíte de regressão. A [saída bruta](carga-0194.jsonl) inclui dados de abertura, gravação, memória, DOM, intervalos acima de 50 ms e conexões montadas.

1. Instalar dependências com `npm ci` e garantir Chromium disponível para Playwright. O executor aceita `CHROMIUM_PATH`. Executar `npm run build`, `npm test` e `npm run test:e2e -- --workers=2`.
2. Iniciar o servidor abaixo e mantê-lo em outro terminal.

```sh
npx vite preview --host 127.0.0.1 --port 4174 --strictPort
```

3. Executar um comando de cada vez na raiz, em um terminal compatível com shell POSIX. O redirecionamento cria arquivos locais de resultados.

```sh
npm run --silent test:stress > carga-local.jsonl
npm run --silent test:session > sessao-local.jsonl
PALM_COUNTS=400,5000,10000 PALM_TRACE=1 npm run --silent test:stress > perfil-local.jsonl
PALM_COUNTS=10000 PALM_PROBE=1 npm run --silent test:stress > diagnostico-local.jsonl
```

O ensaio usa 20 colunas. A distância entre origens dos nós é 250 × 160 ou 55 × 42 unidades. Cada linha tem 19 conexões. A cada 5 nós há um traço de 90 pontos. Cada bloco iniciado de 100 inclui uma imagem PNG distinta de 96 × 96 e um grupo de 4 nós. Cada bloco iniciado de 400 inclui uma Folha, uma tabela com fórmula e um gráfico vinculado, contabilizando a tabela e o gráfico dentro do total de nós. Com 10 mil nós há 9.500 conexões, 2.000 traços, 100 imagens, 100 grupos, 25 Folhas, 25 tabelas e 25 gráficos.

Cada percurso tem 60 quadros de ida e volta, passo de 18 px e zoom de 100%. Cada cena abre e salva uma vez e aquece antes dos cinco percursos. Abertura mede a validação e carga até dois quadros, excluindo a leitura do banco. Os tempos de abertura e gravação são observações individuais. Após cada cena, a recarga verifica contagens, cálculo e referência do gráfico. Em Linux com limite de memória em cgroup v2, o teste interrompe novas medições ao detectar mais de 80% de uso nos pontos de verificação. Em outros sistemas, acompanhar a memória manualmente e começar com `PALM_COUNTS=400,1000`.

**Pendente em máquina física** — executar a bateria com `PALM_HEADED=1` em primeiro plano, sem outras cargas. Registrar CPU, RAM, GPU, estado da aceleração em chrome://gpu, sistema, versão do navegador e escala. Comparar perfis iguais, incluir um arquivo representativo autorizado e preservar seus dados fora do repositório.
