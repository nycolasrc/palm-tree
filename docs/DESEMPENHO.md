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
