# Palm Tree Desktop · 1.0.0-beta.73

## Desktop 1.0.0-beta.73 · Títulos e listas no Germinar

Abra **Germinar → Ver exemplo**. A primeira linha define o tema. Use `# Viagem`, `## Orçamento` e `### Alimento` em linhas separadas para criar níveis. Repita `##` para voltar ao nível de Orçamento. A prévia mostra os marcadores e o quadro destaca títulos pelo peso e tamanho do texto.

Use `-`, `*`, `+`, `•`, `1.` ou `1)` para listar ideias no mesmo nível. Tab cria um subitem. Uma lista com vários itens sem título recebe o tema editável “Lista”. Os marcadores orientam as conexões e ficam fora do texto dos nós. Desmarque **Uma ideia por linha** para ativar a interpretação.

O limite continua em 80 nós na hierarquia explícita. Uma opção para personalizar a aparência dos títulos fica para avaliação e aprovação futura.

## Desktop 1.0.0-beta.72 · Visualização lateral do Germinar

Em **Germinar** (Alt+G), escreva ou revise as ideias à esquerda e acompanhe a hierarquia à direita. A visualização tem rolagem própria e permite recolher ramos sem removê-los do mapa. A legenda abre junto ao editor. Abaixo de 760 px de largura, a visualização fica abaixo dos controles para preservar a leitura.

A criação do mapa continua dependendo do botão **Germinar**. O formato dos dados e os limites de interpretação permanecem iguais. Um ajuste manual da largura dos painéis fica para avaliação futura, mediante aprovação.

## Desktop 1.0.0-beta.71 · Legenda do Germinar

Abra **Germinar → Legenda**. Em **Símbolos**, cada sinal tem uma explicação e um exemplo. Em **Exemplo**, compare o texto da viagem com os ramos que ele cria e clique nos títulos para recolhê-los. Em **Atalhos**, consulte as teclas de recuo e navegação.

A legenda aparece ao lado do editor em janelas largas e acima do rascunho nas estreitas. O exemplo é independente do rascunho. As regras de interpretação continuam iguais. A inclusão de outros exemplos fica para avaliação e aprovação futura.

## Desktop 1.0.0-beta.70 · Exclusão pelo cabeçalho

Clique com o botão direito na letra de uma coluna ou no número de uma linha. Escolha **Deletar coluna B** ou **Deletar linha 3**, por exemplo. O menu indica o alvo e exclui só ele, mesmo com outra seleção ativa. No quadro, Ctrl+Z desfaz a exclusão. No editor completo, confirme com **Aplicar** ou descarte com **Cancelar**.

Em tabelas filtradas ou ordenadas, a ação usa o índice original do cabeçalho. A tabela mantém ao menos uma linha e uma coluna. Desfaça mesclagens que cruzem o alvo antes de excluí-lo. Uma possível extensão, sujeita a aprovação, é incluir inserção antes ou depois no mesmo menu.

## Desktop 1.0.0-beta.69 · Gráficos e fórmulas pelo teclado

Os gráficos com várias séries aceitam todas as séries numéricas visíveis do intervalo. Em **Dados**, marque e reordene as séries. Em **Aparência**, ajuste a cor de cada uma. A barra mostra atalhos para as seis primeiras. Com mais de 12 séries, a legenda resume as restantes, mantendo os dados no gráfico. Pizza e rosca continuam usando uma série por vez.

Para somar B2 até F2, em G2 digite `=SOMA(`, pressione ← e estenda a seleção até B2 com Shift + ←. Ctrl + Shift + seta vai até a borda do bloco de dados. Use Enter para confirmar ou ponto e vírgula para iniciar outro argumento. A seleção funciona no quadro e na grade original, pela célula ou pela barra de fórmulas. Os intervalos seguem os endereços originais e podem incluir linhas ocultas.

Como próximo passo, a legenda de gráficos densos poderá ganhar uma lista expansível, após aprovação.

## Desktop 1.0.0-beta.68 · Germinar com subníveis e cor de destaque

Em **Elementos → Germinar** (Alt+G), abra **Legenda** para consultar símbolos e atalhos. Escreva “Viagem” na primeira linha e “Orçamento: Transporte, Alimento: Pão, Ovo.” na segunda. O segundo par de filhos pertence a Alimento. Para voltar ao nível anterior na mesma linha, use “Orçamento: Transporte (Ônibus, Avião), Alimento (Pão, Ovo)”.

Use Tab e Shift+Tab para ajustar o recuo da linha. Enter mantém o recuo. A prévia permite recolher ramos. Listas e títulos Markdown básicos também funcionam. Erros de agrupamento indicam a linha. Para manter a pontuação como texto, marque **Uma ideia por linha**. O limite continua em 8.000 caracteres e 80 nós na hierarquia explícita. Na revisão aninhada, o menu de cada nó permite adicionar filhos e a limpeza remove apenas subárvores repetidas sob o mesmo pai.

Em **Configurações → Aparência**, confira a amostra ao alterar o destaque. A escolha alcança a biblioteca, menus, ferramentas, seleção e controles de tabelas, inclusive no Terminal. Cores muito escuras recebem uma variação mais clara na interface para manter o contraste. Os fundos dos temas e as cores salvas nas Trees permanecem independentes.

A próxima melhoria proposta é reordenar ramos por arraste na revisão, sujeita a aprovação.

## Desktop 1.0.0-beta.67 · Germinar

Abra **Elementos → Germinar** ou pressione **Alt+G**. Com o campo vazio, use **Ver exemplo** ou escreva o tema na primeira linha. A prévia acompanha a digitação. Títulos seguidos de listas, cabeçalhos Markdown e ramos como “Roteiro: praia, trilha” ajudam a organizar o texto. **Uma ideia por linha** preserva frases sem separar pelas vírgulas.

Em **Organizar**, revise os ramos antes de inserir. **Remover repetições** mantém a primeira ocorrência no mapa, inclusive quando há repetições entre ramos. Use **Desfazer limpeza** antes da próxima edição para recuperá-las. Os nós com filhos já incluem o atalho para recolher o ramo. Ctrl+Z desfaz a criação do mapa inteiro.

A organização usa regras locais, com até 8.000 caracteres e 80 ideias, em dois níveis abaixo do tema. A próxima melhoria proposta é aceitar hierarquias mais profundas por recuo, sujeita a aprovação.

## Desktop 1.0.0-beta.66 · Predefinições

Em **Configurações → Aparência**, escolha a cor de destaque com a paleta do Palm Tree ou digite o código hexadecimal. Pressione Esc para fechar a paleta e continuar nas configurações.

Em **Configurações → Predefinições**, abra uma seção para ajustar fonte, tamanhos, cores, nós, formas, ícones, cartas, notas, linhas e conexões. Os padrões de criação valem para novos elementos. As ferramentas de desenho e a grade compartilham os ajustes com seus atalhos no editor e podem mudar imediatamente. **Restaurar predefinições** repõe os padrões desses grupos sem recolorir elementos existentes.

As escolhas ficam no dispositivo, separadas entre navegador e desktop. A próxima etapa proposta, salvar conjuntos nomeados de predefinições, aguarda aprovação.

## Desktop 1.0.0-beta.65 · Atalho de ramo permanente

Use **Recolher ramo** em um nó com saídas ou crie um **Nó conectado** para manter o ícone acima do nó. Clique no ícone para expandir ou recolher a cadeia. **Remover ramo** no menu de contexto expande o ramo e retira o atalho sem apagar nós, conexões ou as escolhas dos sub-ramos.

O campo foldBranch guarda o estado na Tree. Verdadeiro indica recolhido, falso indica expandido e a ausência do campo indica que não há atalho. O ramo segue as conexões atuais. O histórico permite desfazer e refazer a remoção. O próximo passo proposto, após aprovação, continua sendo otimizar o histórico de grupos mistos com fotos e desenhos.

## Desktop 1.0.0-beta.64 · Desfazer e refazer

Na [Beta 64](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.64), editar a cor de uma conexão e usar Ctrl+Z ou Ctrl+Y preserva o fio e atualiza as setas. O editor reaproveita nós e imagens intactos ao restaurar edições compatíveis de curvas, formas e grupos. A web e o launcher mantêm o formato de histórico existente.

A restauração completa continua disponível para mudanças estruturais, edições em mais de 32 nós e alterações de fotos, traços ou tabelas. Em quadros com virtualização de fios, mudanças de geometria podem reconstruir a camada de conexões. O próximo passo proposto, após aprovação, é otimizar o histórico de grupos mistos com fotos e desenhos.

## Desktop 1.0.0-beta.63 · Zoom e seleção múltipla

A [Beta 63](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.63) reaproveita guias e alças de curvas durante o zoom e compartilha a medição da área visível entre nós e conexões. Rotas com segmentos que aparecem conforme a escala ainda recalculam as alças.

Na web e no launcher, o retângulo destaca os itens durante o arraste e atualiza os painéis ao soltar o mouse. Selecionar traços preserva a pintura das camadas. A validação de desempenho foi feita em Linux sem tela. O próximo passo proposto, após aprovação, é medir o zoom com fotos grandes e aceleração gráfica no Windows.

## Desktop 1.0.0-beta.62 · Desempenho em Trees pequenas

A [Beta 62](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.62) reaproveita guias, setas e rótulos ao mover nós. O encaixe evita atualizar fios quando a posição continua igual. Durante a digitação, o indicador de salvamento só muda quando há uma nova mensagem ou estado. A frequência de gravação foi preservada.

O zoom adia efeitos de desfoque e brilho até o movimento terminar. A câmera evita repintar a camada de desenho vazia. A web e o launcher usam o mesmo editor. O próximo passo proposto, após aprovação, é medir a fluidez no Windows com aceleração gráfica e a Tree de uso diário.

### Medição no launcher

Com as dependências da raiz instaladas, rode `node desktop/small-benchmark.cjs /caminho/para/palm-tree`. O teste usa um perfil temporário com oito nós e sete fios, em 1440 × 900, e confere a gravação. Cada operação tem cinco eventos de aquecimento e 50 amostras. Valores médios em milissegundos por evento de JavaScript e layout em três execuções por versão no mesmo Electron em Linux sem tela.

| Operação | Beta 61 | Editor da Beta 62 |
| --- | ---: | ---: |
| Arraste com encaixe | 1,99 | 0,53 |
| Arraste livre | 3,50 | 0,83 |
| Digitação | 1,32 | 0,19 |
| Deslocamento da câmera | 0,18 | 0,20 |
| Zoom | 0,29 | 0,26 |

Os tempos da câmera variaram pouco. O teste sintético não mede a apresentação de quadros pela GPU nem a latência total do mouse.

## Desktop 1.0.0-beta.61 · Contorno com um clique

O A vazado na barra liga o contorno preto de 1 px ou desliga o efeito. Para ajustar a largura, use **A+ → Contorno do texto**. O menu mostra a largura atual e oferece prévia de 0,25 a 4 px. Os textos existentes mantêm seus ajustes. Desligar e ligar novamente pelo atalho volta a 1 px.

A [Beta 61](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.61) compartilha o controle entre web e launcher. A largura continua valendo para o objeto inteiro. Próximo passo após aprovação é avaliar ajustes por trecho.

## Desktop 1.0.0-beta.60 · Contorno do texto e barra unificada

Selecione uma forma para acessar texto, preenchimento e bordas na mesma barra. Em telas estreitas os controles ocupam mais de uma linha. O A vazado ao lado de Sombra abre **Contorno do texto**. Passe o mouse pelas larguras de 0,25 a 4 px para conferir o efeito. **Sem contorno** desliga a borda preta, que vem desativada por padrão.

A [Beta 60](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.60) aplica a largura ao objeto inteiro ou à face atual da carta. O contorno não é aplicado às células de tabelas ou aos gráficos. Próximo passo após aprovação é avaliar larguras personalizadas por trecho de texto.

## Desktop 1.0.0-beta.59 · Cor da grade

No menu da grade, abra **Cor da grade** para escolher uma amostra ou digitar um código hexadecimal. Esc cancela a prévia. A cor vale para pontos, quadrados e linhas, inclusive em exportações com grade. A opacidade continua independente. Restaurar padrões recupera as cores originais e as demais configurações da grade.

A [Beta 59](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.59) mantém a preferência no perfil local da web ou do launcher. Cada tema pode suavizar a intensidade da grade. Próxima avaliação após aprovação é conferir o contraste com fotos claras.

## Desktop 1.0.0-beta.58 · Cores das formas

Padrão, Vidro e À mão usam as mesmas cores iniciais de fundo, borda e texto. Vidro conserva a transparência e À mão altera o contorno. Mudar apenas o estilo preserva as cores e o degradê da seleção. Escolher uma cor de vidro nesta abertura do menu e aplicar substitui o preenchimento. A seta ao lado da amostra restaura a cor padrão para novas formas.

A [Beta 58](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.58) preserva as formas já salvas. A preferência antiga igual ao tom de fábrica (#46b9a8) passa ao novo padrão, pois versões anteriores não distinguiam essa escolha manual. Próximo passo após aprovação é revisar a legibilidade do vidro sobre fundos claros.

## Desktop 1.0.0-beta.57 · Ramos e Terminal

O símbolo de ramificação aparece acima do canto direito do nó recolhido. Clique nele para expandir ou use o menu de contexto para recolher e expandir. O botão acompanha a escala e a rotação do nó.

Em **Temas → Terminal → Paleta**, escolha Phosphor (verde), Amber (âmbar), DOS (branco) ou BIOS (branco sobre azul). As preferências CRT ficam no dispositivo. A [Beta 57](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.57) compartilha o editor entre web e launcher. Próximo passo sugerido após aprovação é avaliar a legibilidade do indicador em mapas densos com zoom distante.

## Desktop 1.0.0-beta.56 · Estilos das formas

Em **Formas**, abra os ajustes ao lado de **Personalizadas**. Padrão, Vidro e À mão definem a aparência das próximas formas. A escolha e a cor do vidro ficam neste dispositivo. **Aplicar à seleção** altera formas selecionadas em uma ação reversível. Vidro substitui o preenchimento pela cor escolhida. Padrão e À mão conservam as cores existentes.

A opção anterior do tema Glass continua valendo para formas sem estilo explícito. Estilos explícitos acompanham a Tree em qualquer tema. O traçado à mão é estável e reutilizado na exportação. O vidro exportado usa transparência fixa, sem desfoque do quadro. Cartas, notas, diagramas por etapas, textos, ícones e conexões mantêm seus próprios controles. Próximo passo sugerido após aprovação é avaliar traços orgânicos para conexões.

## Desktop 1.0.0-beta.55 · Cores do Funil e da Pirâmide

Selecione um diagrama para acessar **Geral** e as cores numeradas de cima para baixo. Geral substitui as cores individuais e o degradê por uma cor uniforme. Ctrl+Z recupera a paleta. Novas etapas herdam o fundo geral e a remoção descarta a cor da faixa excluída.

As cores opcionais ficam em stageColors, na ordem dos rótulos. A geometria das faixas é compartilhada entre quadro, miniatura e exportação. A tipografia continua comum a todas as etapas. Próximo passo sugerido após aprovação é permitir reordenar etapas junto com suas cores.

## Desktop 1.0.0-beta.54 · Formas e cartas em centímetros

Em Formas personalizadas ou Elementos → Carta, clique em **px** ou **cm** junto às medidas para converter largura, altura e a lista de formatos. A escolha vale para os dois menus durante a sessão. Use vírgula ou ponto decimal. A rotação e a troca de unidade preservam os valores internos.

A referência é 96 px para 2,54 cm. As cartas predefinidas mantêm o arredondamento original em pixels e indicam os milímetros no título. A escala de impressão depende da exportação e da impressora. Próximo passo sugerido, após aprovação, é avaliar a mesma alternância nas medidas de elementos já inseridos.

## Desktop 1.0.0-beta.53 · Funil e Pirâmide

Em **Elementos**, escolha Funil ou Pirâmide e clique no quadro. Ambos começam com três etapas. Selecione a forma para adicionar uma faixa com + ou remover a última com −. O mínimo é uma etapa. Dê dois cliques no rótulo para editar. Enter confirma, Esc cancela e Tab avança. Ctrl+Z desfaz a remoção.

Cada diagrama é uma forma única. Os rótulos ficam em ordem de cima para baixo no campo de texto, separados por quebras de linha. Cores e tipografia valem para o conjunto. Aumente a forma para acomodar textos longos. Como próximo passo, avaliar cores por etapa e reordenação após aprovação.

## Desktop 1.0.0-beta.52 · Desvio em curva

Selecione uma conexão e escolha **Desviar de obstáculos em curva** na barra contextual ou no editor da linha. A rota acompanha os elementos visíveis e volta à curva normal quando a região fica livre. O desvio ortogonal continua disponível.

O cálculo usa as rotas candidatas do desvio ortogonal com curvas suaves nas mudanças de direção. Pontos intermediários manuais têm prioridade. Em espaços muito apertados, pode haver sobreposição. Próximo passo sugerido, sujeito a aprovação, é ampliar os testes em mapas densos no Windows.

## Desktop 1.0.0-beta.51 · Conexões e ramos

- Segure Shift e arraste um elemento conectável até destacar uma linha. Solte o mouse para inserir ou solte Shift primeiro para só mover. Shift + clique mantém a seleção múltipla. Use a alça nas tabelas. Em grupos, o item agarrado recebe a conexão.
- A mira prioriza o ponteiro e depois o centro do elemento. Ignora fios livres, bloqueados, com pontos manuais ou ligados a vizinhos imediatos. Uma cadeia simples pode ser religada na origem. Bifurcações preservam seus vínculos.
- Clique direito no nó e use **Recolher ramo** ou **Expandir ramo**. A hierarquia segue a origem e o destino dos fios, independentemente da seta. Caminhos com outro pai aberto continuam disponíveis. O estado acompanha a Tree e o histórico.
- Próximo passo após aprovação do usuário é validar mapas reais densos no Windows e avaliar um atalho direto no indicador de ramo.

## Desktop 1.0.0-beta.50 · Terminal

Em Temas, selecione Terminal e escolha verde, âmbar ou branco. Linhas CRT, brilho, cursor, digitação e glitch são independentes. O glitch vem desligado. O prompt é decorativo e não executa comandos. As animações respeitam a redução de movimento e o controle de animações de fundo. A interface usa JetBrains Mono local e preserva a fonte dos documentos. O tema e seus ajustes ficam no dispositivo.

Teste com `?launcher=1&theme=terminal` e tests/e2e/themes.spec.ts. Próximos passos após aprovação — medir o brilho com muitas conexões no Windows e validar a atualização da Beta 49 para a [Beta 50](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.50) em instalação real.

## Desktop 1.0.0-beta.49 · Costa tropical

Em **Temas → Tropical**, a praia agora combina luz fotográfica, aquarela e grão fino. O fundo local em WebP aparece na biblioteca e no quadro, inclusive offline. Em telas verticais o enquadramento prioriza os coqueiros e a faixa de areia. O recorte varia conforme a tela, sem esticar a paisagem. A mudança preserva as Trees e as fotos personalizadas.

A [Beta 49](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.49) utiliza a mesma arte na web e no launcher. Próxima validação após aprovação do usuário é conferir contraste em monitores ultralargos e a atualização da Beta 48 em Windows real.

## Desktop 1.0.0-beta.48 · Tamanho e grade adaptativa

Nós começam com 140 px de largura e altura automática. Arrastar só na horizontal mantém a altura automática. Dê dois cliques na alça ou escolha **Restaurar tamanho padrão** em Precisão ou no menu de contexto. A ação em lote respeita bloqueios e pode ser desfeita. Cartas, notas, formas e imagens recuperam as dimensões de inserção padrão. Imagens usam a proporção atual da foto carregada com até 600 px no maior lado. Ctrl ou Cmd suspende o encaixe durante o gesto.

A grade reduz a densidade ao afastar a câmera. As subdivisões no zoom alto são visuais. O menu da grade guarda opacidade, espaçamento, adaptação e encaixes neste dispositivo. Restaurar tamanhos conserva as posições e pode causar sobreposição em grupos compactos. Use a distribuição em Precisão se necessário.

A [Beta 48](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.48) compartilha o editor entre web e launcher. Próximo passo após aprovação do usuário é validar a atualização da Beta 47 em Windows real e avaliar a legibilidade em telas de alta densidade.

## Desktop 1.0.0-beta.47 · Paleta de degradê

Na barra flutuante das formas, **Degradê** fica entre **Fundo** e **Borda**. Selecione um ponto e clique na amostra de cor para abrir a paleta do Palm Tree. Use as cores predefinidas, recentes ou um código hexadecimal. Esc fecha a paleta e cancela a escolha em andamento. **Aplicar** confirma o degradê em uma única etapa do histórico.

A [Beta 47](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.47) usa o mesmo editor na web e no launcher. O conta-gotas depende do suporte do navegador. A atualização de uma instalação existente da Beta 46 ainda precisa de validação em Windows real.

## Desktop 1.0.0-beta.46 · Estilos e foto de fundo

O launcher reúne os ajustes de foto de fundo, a sombra de texto, as prévias ao passar o mouse, o vidro opcional nas formas e os degradês com até cinco pontos. Em **Temas**, escolha uma foto e abra **Ajustar foto**. No Windows, use **Verificar atualizações** na biblioteca para consultar a nova versão.

A entrega da web e do desktop passa a usar o mesmo commit. Os instaladores e o arquivo de integridade ficam na [release da Beta 46](https://github.com/nycolasrc/palm-tree/releases/tag/v1.0.0-beta.46). A atualização de uma instalação existente da Beta 45 ainda precisa de validação em Windows real.

## Desktop 1.0.0-beta.45 · Tropical

Em Temas, escolha Tropical para aplicar o fundo de praia ilustrado, os painéis verde-petróleo e os destaques em turquesa e laranja. A ilustração vetorial tropical.svg é local e estática. A escolha fica no dispositivo e a foto personalizada tem prioridade no quadro. O tema não altera as Trees. A prévia web aceita `?launcher=1&theme=tropical`.

Teste em tests/e2e/themes.spec.ts. Próximos passos após aprovação — revisar o enquadramento em monitores ultralargos e a padronização das barras de rolagem. A instalação da Beta 44 para a 45 ainda precisa de validação em Windows real.

## Desktop 1.0.0-beta.44 · Download e reinício

No Windows, a consulta ao feed do instalador e a transferência repetem uma vez após determinados erros temporários de rede. O launcher ignora progresso atrasado e evita repetir o mesmo percentual. O instalador passa por nova verificação SHA-256 antes da instalação. O salvamento e a sincronização da biblioteca continuam obrigatórios.

Após salvar, o launcher espera até 10 segundos pelo sinal de encerramento do electron-updater. Se ele falhar ou não chegar, o editor é liberado e permite repetir com o arquivo já preparado na mesma sessão. Um arquivo ausente ou adulterado exige nova verificação. Depois do sinal, a janela é destruída para que o bloqueio de saída do editor não retenha o executável. O NSIS aguarda até 30 segundos pela liberação do arquivo. O sinal confirma a entrega ao atualizador e não garante que o instalador terminou.

Validação com testes de transferência, integridade, interrupção e retorno em desktop/windows-update-test.cjs, além de desktop/update-smoke.cjs. Próximo passo — validar no Windows a passagem desta versão para a seguinte, com Tree grande, antivírus ativo e atualização ao fechar. A primeira instalação da Beta 44 ainda parte do fluxo anterior. A padronização global das barras continua pendente de aprovação.

## Desktop 1.0.0-beta.43 · Seletor de fontes

A lista de fontes usa a mesma barra fina dos formatos de formas, com trilho transparente e cor do tema. Testes em `tests/e2e/fonts.spec.ts` cobrem Padrão, Glass e Espaço. O sistema operacional pode controlar quando a barra aparece.

Continua pendente de aprovação a medição da seleção em Trees grandes no Windows descrita na Beta 42.

## Desktop 1.0.0-beta.42 · Seleção por arraste

O retângulo usa o movimento mais recente de cada quadro e processa a última posição pendente ao soltar o mouse. A geometria dos itens e o ponto médio dos fios são calculados uma vez por gesto. O editor aplica as diferenças entre seleções, atualiza a barra quando o conjunto muda e redesenha a camada de lápis quando a seleção de traços muda. Na visão densa, o destaque é mais simples e os controles dos nós aparecem ao passar o ponteiro. Mover vários nós reutiliza a lista de IDs e evita reaplicar o estado de Shift a cada movimento.

Em Electron Linux com tela virtual e tema Espaço, 32 movimentos mantendo 10 nós selecionados passaram de 384 chamadas de atualização da interface e 32 redesenhos da camada de lápis para zero de ambos. O intervalo mediano até o próximo quadro passou de 37,1 para 16,6 ms. Na mesma execução da Beta 42, com 100, 500 e 1.000 nós, os intervalos foram 16,3, 17,2 e 36,1 ms. Com testes de navegador em paralelo, o intervalo para 1.000 nós chegou a 66,9 ms. As medições incluem a espera pela atualização da tela e variam com a carga da máquina. A entrada de novos itens na seleção tem custo adicional.

Para reproduzir, use `node desktop/selection-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright e uma janela de pelo menos 1200 × 750. O teste também amplia a seleção por etapas. Veja `tests/e2e/selection42.spec.ts` para grupos mistos, alteração do conjunto, conexões, soltura rápida e movimento de múltiplos nós.

Próximo passo após aprovação — medir no Windows com Trees reais de 1.000 itens ou mais, separando o custo de pintar o quadro do custo de incluir muitos elementos de uma vez.

## Desktop 1.0.0-beta.41 · Temas e efeitos visuais

Espaço reutiliza 64 intensidades de brilho para as estrelas maiores. Glass calcula a luz em uma grade de até 80 pixels no lado maior e reutiliza a memória de cada linha. A resolução da Tree e das exportações permanece igual. A biblioteca evita desfocar novamente o gradiente animado. Com transparência reduzida, ela desliga o fundo que ficaria escondido. As barras suspendem o desfoque durante o arraste da câmera e o zoom no Glass. A troca de tema libera o canvas anterior.

Para comparar as versões, use `node desktop/theme-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright em um perfil temporário. Em 3,2 segundos por tema no Electron Linux com tela virtual, o Espaço passou de 600 para 150 chamadas de desenho por quadro (36 quadros em cada versão). No Glass, a grade passou de 112 × 71 para 80 × 51 (26 quadros em cada versão). Esses números medem trabalho de desenho, sem estimar consumo total de CPU ou GPU.

Próximo passo após aprovação — medir a fluidez no Windows com Trees grandes e comparar o uso de GPU durante a navegação e em repouso. Os testes de regressão ficam em `tests/e2e/themes.spec.ts`.

## Desktop 1.0.0-beta.40 · Colagem e duplicação

As correções da Beta 39 e os recursos da Beta 40 estão juntos neste instalador. O menu **Colar** mantém texto completo, estilos e grupos copiados no Palm Tree. O quadro aceita textos externos e imagens. As colagens sucessivas verificam as posições de cada membro, incluindo desenhos, fotos e linhas livres. Se a origem ficar fora da área visível, a cópia vai para perto do ponteiro ou para o centro da tela. O contorno verde temporário respeita a preferência de animações.

| Atalho padrão | Ação no quadro |
| --- | --- |
| Ctrl+V | Colar com deslocamento, evitando posições já ocupadas |
| Ctrl+Alt+V | Centralizar a seleção copiada no cursor |
| Ctrl+Alt+Shift+V | Colar na posição original, inclusive sobre a origem |
| Alt+Shift+V | Substituir o conteúdo de um nó selecionado, preservando o estilo do destino |
| Ctrl+Shift+V | Colar estilo |
| Ctrl+D | Duplicar. Mova a cópia e repita o atalho para reproduzir o deslocamento |
| Alt+Shift+→ ou Alt+Shift+↓ | Duplicar à direita ou abaixo com 30 unidades de intervalo |

Os atalhos podem ser personalizados. A verificação usa as coordenadas de referência dos elementos. As bordas ainda podem se sobrepor. No navegador, o menu e os atalhos especiais podem exigir autorização de leitura. A transferência entre abas usa um identificador aleatório e BroadcastChannel. Mantenha a aba de origem aberta até colar, no mesmo navegador e site. Se a seleção identificada não estiver disponível, o editor pede outra cópia. O launcher usa a colagem nativa da janela ativa.

Para validar, use `tests/e2e/paste40.spec.ts` e `node desktop/paste-smoke.cjs CAMINHO_DO_EXECUTAVEL` com Playwright. Verifique também os atalhos no teclado do usuário, pois o sistema operacional pode reservar combinações. Próxima proposta sujeita a aprovação — Beta 41 para otimizar temas e efeitos visuais.

## Desktop 1.0.0-beta.38 · Colagens sucessivas

Ctrl+V desloca cada nova cópia de um nó em 30 unidades para a direita e para baixo, pulando posições já ocupadas na diagonal. O primeiro nó serve de referência para o conjunto. O grupo mantém o espaçamento e as conexões. Desfazer, excluir ou mover libera a posição. O deslocamento é pequeno e as bordas das cópias ainda podem se sobrepor. A duplicação por arraste e a colocação explícita de componentes e Folhas mantêm o comportamento anterior.

O teste em `tests/e2e/copy-integrity.spec.ts` cobre três colagens pela área de transferência, desfazer e colar novamente, além de colagens de grupos. Esta correção ocupa a Beta 38. A otimização de temas e efeitos visuais fica proposta para a Beta 39 e aguarda aprovação.

## Desktop 1.0.0-beta.37 · Memória em sessões longas

Cada aba mantém até 50 etapas de desfazer. O histórico mantém o estado mais recente de cada pilha completo e guarda as diferenças de versões consecutivas quando a alteração é pequena. Desfazer ou refazer reconstrói o estado anterior sem perder texto, inclusive caracteres Unicode. Os arquivos, backups e versões de recuperação continuam no formato anterior.

Ao trocar ou limpar a Tree, o editor libera as miniaturas e os dados usados para atualizar tabelas e gráficos. Remover ou substituir uma imagem também libera sua prévia. O original permanece disponível para desfazer, conforme o histórico.

Para medir, use `node desktop/memory-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright instalado. O teste cria três históricos de Trees simuladas de 1.200 nós, registra 100 alterações de texto por histórico, força a coleta de lixo e confere as 50 etapas nos dois sentidos. No Electron Linux, o aumento de memória JavaScript retida passou de 55,3 MiB na Beta 36 para 1,9 MiB na Beta 37. Essa medição isola o histórico e não representa toda a memória do processo. O teste de abas em `tests/e2e/studio.spec.ts` verifica separadamente a troca entre duas Trees após 70 edições em cada uma.

Limitações e próximos passos — Estados com mais de 4.194.304 caracteres, alterações extensas e documentos pequenos conservam cópias completas. Os ganhos dependem do conteúdo. Repetir com sessões reais no Windows e acompanhar o uso total de memória, inclusive das imagens. A próxima etapa proposta é a Beta 38 para temas e efeitos visuais. Aguardar aprovação antes de começar.

## Desktop 1.0.0-beta.36 · Tabelas e gráficos

Na abertura da Tree e em cada atualização de vínculos, os gráficos, indicadores e tabelas compartilham os resultados numéricos e formatados de cada origem. A projeção do gráfico respeita os filtros sem apagar o valor da célula usada por uma fórmula ou indicador. O editor descarta esses resultados ao terminar a atualização. Ao alterar a origem, confere séries, rótulos, coordenadas e valores antes de redesenhar cada gráfico. Uma mudança de estilo ou uma atualização completa ainda força o desenho.

Durante a digitação na mesma célula, o editor compara os resultados e redesenha apenas as células que mudaram, inclusive fórmulas dependentes e erros. A primeira edição, filtros ativos, mesclagens, regras condicionais, células muito pequenas e mudanças de tamanho mantêm o redesenho completo. O painel de dados reaberto pelo indicador de filtro isolado volta à ordenação da coluna quando não há ordenação global.

No Electron Linux, uma Tree simulada com 2.500 células (2.450 fórmulas), oito gráficos e oito indicadores foi medida na ordem 35, 36, 36, 35. As medianas da montagem passaram de 163,8–185,7 ms para 74,8–81,2 ms. As da atualização de vínculos passaram de 31,3–33,3 ms para 23,7–25,9 ms e as do segundo evento de digitação de 20,3–23,2 ms para 7,3–7,8 ms. As chamadas ao cálculo da grade passaram de 33 para uma na montagem e de quatro para uma na atualização.

Para repetir, use `node desktop/table-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright instalado. O teste descarta duas rodadas e usa a mediana de sete. Mede o trabalho síncrono de montagem da Tree, atualização dos vínculos após mudar A1 e segundo evento de digitação em A1. Confere o primeiro valor de cada gráfico e o texto de cada indicador. Os tempos não incluem a composição final da tela ou a gravação em disco.

Os testes em `tests/e2e/table-performance.spec.ts` comparam o resultado visual do redesenho parcial com o completo, verificam gráficos e vínculos com filtros isolados e conferem números, datas, erros, ciclos e limite de cálculo. O editor ainda avalia a grade inteira a cada edição e o custo cresce conforme a complexidade das fórmulas. Repetir a medição com Trees reais no Windows. A próxima etapa proposta é a Beta 37 para memória em sessões longas, seguida da Beta 38 para temas. Aguardar aprovação antes de iniciar cada etapa.

## Desktop 1.0.0-beta.35 · Salvamento em segundo plano

O salvamento automático usa uma pausa na edição para capturar o quadro e envia a gravação do IndexedDB a um Worker local. O editor reutiliza a parte já serializada de nós e desenhos e só reaproveita o histórico compactado se as versões e os índices das imagens permanecerem válidos. O Worker é encerrado após 30 segundos de inatividade. A captura inicial ainda ocupa a janela do editor e a gravação nativa em disco continua em uma etapa separada.

Trocar de Tree ou fechar o launcher aguarda a fila e confere a última edição. Se o Worker ficar indisponível, o editor verifica se a revisão já foi gravada antes de tentar diretamente. A validação de conflitos entre janelas continua ativa. Falhas de armazenamento mantêm o aviso de erro e a opção de baixar o JSON.

Na comparação com a Beta 34 no Electron Linux, usamos uma Tree simulada com 1.200 nós, 600 traços, seis imagens e cinco versões. Em duas rodadas por versão, alternadas na ordem 34, 35, 35, 34, as medianas do bloqueio inicial passaram de 13,1–13,7 ms para 2,8–3,5 ms. As medianas até a conclusão em disco passaram de 101–128,3 ms para 60,9–67,7 ms. Esses tempos variam conforme o equipamento e o conteúdo.

Para repetir, execute `node desktop/save-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright instalado. Cada série descarta duas gravações de aquecimento e mede dez edições de texto. Os quatro tempos em milissegundos medem a etapa síncrona, a próxima chamada de animação, a conclusão no IndexedDB e a conclusão com a cópia em disco, todos a partir do início do salvamento. Os testes em `tests/e2e/autosave.spec.ts` e `desktop/safety-smoke.cjs` cobrem fila, conflito, recuperação e fechamento durante gravação lenta.

Próximos passos — Repetir as medições com Trees reais no Windows. Aguardar aprovação para a Beta 36, focada em tabelas e gráficos. Em seguida, estão previstas a Beta 37 para memória em sessões longas e a Beta 38 para temas.

## Desktop 1.0.0-beta.34 · Busca na biblioteca

A biblioteca prepara o índice de conteúdo da pasta ou visualização aberta após 350 ms. A pesquisa pode começar antes. Nomes e caminhos das pastas são verificados de imediato. Durante a leitura de conteúdo, o título mostra **Buscando…** e os primeiros resultados podem aparecer antes da contagem final. Trocar a consulta ou o filtro substitui a busca anterior. A lista de pastas permanece intacta durante a digitação.

O índice fica na memória da janela, sem novos dados gravados em disco. Um Worker local lê até dois lotes em andamento e devolve o texto normalizado e a quantidade de Folhas. O filtro **Com Folhas** usa esse mesmo índice. A biblioteca reaproveita revisões inalteradas ao atualizar a lista e usa a representação compacta quando as imagens estão em bancos separados. Fechar a biblioteca encerra o processamento. Se o Worker estiver indisponível, a leitura avança em pequenas etapas na interface.

Os testes em `tests/e2e/library-search.spec.ts` cobrem digitação rápida, resultados parciais, acentos, Folhas, edição, renomeação, lixeira, restauração e o modo alternativo. Para repetir as medições, use `node desktop/large-tree-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com Playwright instalado. O campo `sync` mede o tempo síncrono inicial e `total` inclui a espera pelo índice. A série `compact` inclui a remoção dos cartões já exibidos.

No Electron Linux, com 1.000 Trees simuladas de 200 nós cada e uma consulta sem correspondências, a mediana de três ensaios na lista compacta já exibida passou de 220 para 21,4 ms. Ambas as versões tiveram um segundo entre a exibição do último cartão e a busca. Em um ensaio separado, com índice vazio, a etapa síncrona inicial passou de 219,1 para 0,4 ms, mas o tempo total até confirmar a ausência de resultados aumentou de 219,1 para 235,1 ms. A leitura continua em segundo plano enquanto a interface aceita novas consultas.

Limitações e próximos passos — O índice precisa ser refeito ao reiniciar o aplicativo. Uma Tree individual muito grande pode ultrapassar o tempo de um lote, especialmente sem Worker. Repetir os ensaios no Windows com arquivos reais. A próxima etapa proposta é a Beta 35, salvamento em segundo plano, seguida das Betas 36 para tabelas e gráficos, 37 para sessões longas e 38 para temas. Aguardar aprovação antes de iniciar cada etapa.

## Desktop 1.0.0-beta.33 · Betas 31 a 33

**31 · Desenho.** O quadro guarda os contornos dos traços concluídos em coordenadas do documento e transforma o contexto do canvas durante o zoom. Mudanças de pontos, espessura, pincel ou semente renovam o contorno. O traço em andamento e a exportação mantêm a renderização própria.

**32 · Histórico.** Quando até 32 nós simples mudam e o restante do documento é idêntico, desfazer e refazer atualizam esses nós e as conexões afetadas. A ordem e os IDs precisam coincidir. Operações estruturais, grupos, tabelas, imagens e demais alterações complexas continuam com restauração completa. O formato dos arquivos e das cópias do histórico foi preservado.

**33 · Fotos no quadro.** Imagens JPEG e PNG estáticas com lado maior a partir de 1.024 px podem usar prévias de 256 ou 512 px, conforme o tamanho na tela e a densidade de pixels. A geração ocorre em fila durante períodos ociosos. A imagem completa precisa ser carregada uma primeira vez. As prévias ficam fora dos arquivos e o recorte e a exportação usam os originais. Fotos dentro de cartas e imagens animadas seguem o fluxo anterior.

Para repetir a medição com um perfil temporário, execute `node desktop/large-tree-benchmark.cjs CAMINHO_DO_EXECUTAVEL` com as dependências do repositório instaladas. Cada linha de cenário traz os intervalos de animação em ms, o número de intervalos acima de 50 ms e cinco amostras de histórico na ordem captura, desfazer e refazer. As regressões ficam em `tests/e2e/large-tree.spec.ts`.

No Electron Linux em tela virtual de 1260 × 840, o cenário misto da Beta 30 foi repetido com 600 nós, 580 conexões, 120 imagens pequenas e 600 traços. O percentil 95 do intervalo entre quadros no zoom passou de 77,9 para 61,6 ms. Em 60 passos, 14 ultrapassavam 50 ms e agora 5 ultrapassaram. Para alterar um caractere no mesmo cenário, a mediana de cinco chamadas de desfazer passou de 104,2 para 11,9 ms e a de refazer de 102,9 para 12,4 ms. Em um teste separado com 12 JPEGs de 2.400 × 1.600, a exportação recuperou os 12 originais após a redução das prévias.

Com 600 traços e as mesmas conexões, sem imagens, o percentil 95 do zoom passou de 64,9 para 44,3 ms. Com apenas as imagens pequenas e as conexões, a primeira rodada variou de 49,6 para 72,3 ms. Repetindo esse último zoom seis vezes por versão, alternando o código do editor no mesmo Electron, a mediana dos percentis 95 foi de 65,3 ms nas duas versões. Abaixo de 1.024 px, o ganho com prévias não compensou o custo de gerá-las.

As medições são locais e variam conforme hardware e conteúdo. O zoom ainda pode engasgar e a restauração incremental continua comparando os dados do documento. Próximas etapas sujeitas a aprovação individual — 34 para a primeira busca da biblioteca, 35 para salvamento em segundo plano, 36 para tabelas e gráficos, 37 para memória em sessões longas e 38 para temas. Repetir os ensaios com fotos reais e aceleração gráfica no Windows.

## Desktop 1.0.0-beta.30 · Biblioteca e navegação

A biblioteca cria até 48 cartões por quadro, cancela lotes ao mudar de busca e libera as superfícies das miniaturas a mais de 360 px da área visível. Datas e ordenação por nome reutilizam os formatadores. A grade pontilhada reutiliza uma linha ao deslocar a câmera com zoom fracionário.

No Chromium Linux com 1.000 Trees simuladas, a mediana de cinco chamadas síncronas de drawLibrary caiu de 172 para 9 ms até devolver o controle à interface. Os cartões restantes chegam depois. Após 20 deslocamentos de 500 px, as miniaturas de 500 px mantidas passaram de 100 para 8. Com zoom de 33,3%, a mediana do tempo de execução de drawGrid em cinco blocos de 20 deslocamentos passou de 4,2 para 0,21 ms. As medidas excluem a composição final da tela e variam por máquina.

Próximos passos sujeitos a aprovação — medir Trees com muitas imagens no Windows, avaliar o custo da indexação da busca e revisar janelas, sessões e fila de arquivos. Todos os cartões ainda entram no DOM ao terminar os lotes.

## Desktop 1.0.0-beta.29 · Fontes locais

Selecione um texto ou nó e abra a lista de fontes na barra contextual. Passe o ponteiro sobre uma opção para pré-visualizar e clique para aplicar. A interface continua em Poppins.

- Manuscritas — Kalam, Caveat e Patrick Hand.
- Leitura e títulos — Nunito, Manrope, DM Sans, Quicksand, Lora, Cinzel e Lexend.
- Código e pixel art — JetBrains Mono e Pixelify Sans.

Arquivos WOFF2 do Fontsource em `fonts/`, com as respectivas licenças. As novas famílias incluem o conjunto latino regular 400. O navegador pode sintetizar negrito e itálico. O teste `tests/e2e/fonts.spec.ts` verifica carregamento local e persistência após reabrir. Validação adicional no Electron Linux.

A Beta 29 passou a cobrir as fontes. A otimização de memória e abertura da biblioteca continua pendente de aprovação, seguida da revisão de janelas e sessões e dos testes de estresse.

## Desktop 1.0.0-beta.28 · Betas 27 e 28

**27 · Salvamento e janelas.** O editor tenta salvar novamente uma vez quando outra janela mudou apenas metadados compatíveis, como favorito, pasta, nome ou etiqueta. A transação ainda confere a revisão. Se houver conflito de conteúdo, use **↓ JSON** no aviso de erro antes de recarregar. A reserva da Tree precede a alteração do projeto atual e impede que outra janela a envie à lixeira ou substitua seu histórico enquanto estiver aberta.

O desktop bloqueia entradas durante a confirmação final, verifica o estado antes de fechar e libera a edição se o usuário voltar. Para reproduzir a regressão com perfil temporário, execute `node desktop/safety-smoke.cjs CAMINHO_DO_EXECUTAVEL` com Playwright disponível. O teste simula falha e atraso de escrita, recusa de abertura, favorito concorrente e reinício.

**28 · Glass.** O zoom suspende o desfoque de fundo das formas e o reativa 220 ms após a última mudança de escala. O preenchimento, os reflexos e a exportação são mantidos. No ensaio de 2 segundos com 96 retângulos no Electron Linux, o intervalo p95 entre callbacks de animação caiu de 81–83 ms para 37–39 ms na repetição isolada. São medições em tela virtual, sem garantia de desempenho equivalente em Windows.

Próximas etapas propostas, sujeitas a aprovação individual — Beta 29 para memória e abertura da biblioteca, Beta 30 para janelas, sessões e fila de múltiplos arquivos, Beta 31 para testes de estresse. Validar também a migração e o zoom em hardware Windows com imagens e tabelas.

## Desktop 1.0.0-beta.26 · Desempenho dos fundos

Glass e Espaço mantêm a última imagem durante o arraste, a rolagem, o zoom com a roda e a digitação. A animação volta quando a janela está em foco e há tempo livre, após pelo menos 450 ms sem interação. A biblioteca atualiza o fundo até cinco vezes por segundo. A opção **Animações de fundo** continua em Configurações → Geral.

Em `sky.js`, o Glass reaproveita distâncias por linha e coluna e calcula a luz em até 112 pixels no lado maior. O Espaço limita a superfície animada a 960 pixels no lado maior. A grade não requer mais mesclagem a cada quadro. Os limites afetam apenas os efeitos decorativos. Testes em `tests/e2e/themes.spec.ts`.

Próximos passos sujeitos a aprovação — medir sessões longas em Windows com Trees grandes e avaliar a retomada de várias janelas.

## Desktop 1.0.0-beta.25 · Glass escuro

O Glass usa um fundo escuro com degradês discretos e luzes que se movem e se misturam como em um abajur de lava. Em **Mais opções → Avançado → Animações de fundo** ou **Configurações → Geral**, desligue o movimento de Glass e Espaço sem alterar as transições da interface. A preferência é local e compartilhada entre janelas. A opção geral de animações continua tendo prioridade.

A camada em `sky.js` usa uma superfície de até 176 pixels no lado maior para calcular a iluminação. Pausa com a página oculta e deixa a foto pessoal livre no quadro. O efeito não faz parte dos dados ou exportações da Tree. Testes em `tests/e2e/themes.spec.ts`.

Próximos passos sujeitos a aprovação — medir consumo em sessões longas e avaliar a retomada de várias janelas.

## Desktop 1.0.0-beta.24 · Espaço preto

O tema Espaço usa fundo preto na biblioteca, no quadro e na miniatura. Permanecem as estrelas cintilantes e os três planetas em pixel art. A nebulosa e os meteoros foram removidos. A configuração de grade da Tree e a foto pessoal continuam independentes do tema.

Testes em `tests/e2e/themes.spec.ts`. Próximos passos sujeitos a aprovação — medir consumo em sessões longas e avaliar a retomada de várias janelas.

## Desktop 1.0.0-beta.23 · Glass

Em Temas → Glass, a barra superior, as barras inferiores, as abas, os menus e os painéis usam vidro com reflexos e bordas iluminadas. Em Configurações → Aparência, ajuste opacidade e desfoque. A preferência de transparência reduzida do sistema desativa o desfoque.

As formas geométricas usam o próprio contorno SVG como máscara. A cor original, os textos, as bordas e as exportações são preservados. Cartas, notas, ícones e formas sem preenchimento mantêm o acabamento original. Durante o deslocamento e na visão geral de Trees densas, o efeito nas formas mantém o brilho e dispensa o desfoque.

Regressões em `tests/e2e/themes.spec.ts`. Próximos passos sujeitos a aprovação — medir o custo do Glass em sessões longas com muitas formas e avaliar restauração de várias janelas.

## Desktop 1.0.0-beta.22 · Espaço em pixel art

Em Temas → Espaço, a nebulosa ganha estrelas que piscam em ritmos diferentes, meteoros e três planetas que se alternam. O primeiro aparece logo ao entrar. Os demais chegam após pausas de 45 a 95 segundos entre passagens.

A camada decorativa de `sky.js` é local e independente da Tree. Não entra nas exportações. A animação pausa com a página oculta, cede espaço à foto pessoal no quadro e segue Configurações → Geral → Animações. Para acompanhar a preferência de movimento reduzido do sistema, escolha Sistema.

Próximos passos sujeitos a aprovação — medir consumo em sessões extensas e avaliar a retomada de várias janelas. A proposta anterior de ampliar a restauração continua pendente.

## Desktop 1.0.0-beta.21 · Betas 20 e 21

- **20 · Várias janelas.** A fila de cópias locais reúne pedidos de varredura que ainda não começaram e preserva as exclusões pendentes. A última janela aguarda até 30 segundos pela confirmação de salvamento antes de oferecer a saída sem salvar.
- **21 · Retomar sessão.** Ao fechar normalmente, o desktop guarda os identificadores das abas da última janela e a Tree ativa. Na próxima abertura, recupera a ordem e abre a Tree ativa. Se você saiu na biblioteca, volta à biblioteca. Abas na lixeira ou excluídas são ignoradas. Desative em Configurações → Geral → Restaurar abas ao iniciar.
- **Limites.** Outras janelas, histórico de desfazer e mudanças sem confirmação não fazem parte da sessão. A prévia com `?launcher=1` retoma as abas ao recarregar a mesma guia. Arquivos abertos diretamente e recuperação após atualização têm prioridade.

Testes de regressão em `desktop/workspace-smoke.cjs` (duas janelas, 2.000 nós adicionais por Tree, 30 rodadas de escrita em paralelo e reinício) e `tests/e2e/studio.spec.ts`. Próximo passo proposto, sujeito a aprovação — avaliar restauração de várias janelas e medir memória em sessões longas.

## Desktop 1.0.0-beta.19 · Betas 17 a 19

- **17 · Abas e janelas.** Abra outra Tree pela biblioteca para ver as abas. Cada uma mantém seu histórico na memória enquanto estiver aberta e na mesma revisão. No desktop, use Mais opções → Destacar Tree em outra janela ou Arquivos → Nova janela. Se outra janela já estiver editando essa Tree, ela recebe o foco. Feche as janelas extras antes de instalar uma atualização.
- **18 · Configurações.** Use a engrenagem da biblioteca, Mais opções no quadro ou Ctrl + vírgula. Ajuste animações e barras, consulte o desempenho, personalize atalhos e entre no modo foco pelo quadro.
- **19 · Personalização.** Em Ferramentas, escolha os botões visíveis. Em Aparência, ajuste a escala da interface e a cor de destaque. Glass oferece desfoque e opacidade. Uma foto de fundo habilita ajustes de posição, zoom e iluminação. As preferências ficam no dispositivo.


## Backups locais · Beta 16

Em **Biblioteca → Arquivos → Backups locais**, escolha a origem e a versão. A recuperação cria cópias. **Abrir pasta** mostra a subpasta Trees no perfil do Electron. O arquivo library.sqlite guarda revisões incrementais e os arquivos backup-AAAA-MM-DD.sqlite são independentes. Não edite o banco com o aplicativo aberto. Exporte um backup JSON para proteção contra perda do perfil ou do disco.

Para testes do armazenamento use Node 22.13 ou superior com `node --test desktop/vault-test.cjs`. No Linux, execute `node desktop/vault-smoke.cjs /caminho/para/palm-tree` com uma tela disponível. [Medições e limitações](../docs/BETAS-13-16.md)

## Instalar

- **Windows 10/11 x64** — execute `PalmTree-Setup-x64.exe`. Instala por usuário, com atalhos no menu Iniciar e na área de trabalho. Remova em Aplicativos instalados. O instalador ainda não tem assinatura digital. Confirme a origem e o SHA-256 antes de executar.
- **Debian/Ubuntu x64** — na pasta do pacote, execute `sudo apt install ./PalmTree-amd64.deb`. Abra Palm Tree no menu de aplicativos. Remova com `sudo apt remove palm-tree`. A instalação pode precisar de rede para dependências do sistema.

## Usar

Em **Temas**, escolha Padrão, Glass ou Espaço. A preferência persiste no perfil local do aplicativo, separada da versão web.

O aplicativo abre diretamente na biblioteca. Use **+** para criar uma Tree. A biblioteca fica no perfil local do Electron (IndexedDB na origem palm://app). Mantenha a origem, o nome do produto e a pasta de dados estáveis em novas versões.

Para migrar da web, baixe um backup na biblioteca do navegador. No launcher, clique em **Arquivos → Restaurar backup** e confirme a importação como cópias. Para uma única Tree, use **Importar Tree**. A biblioteca é independente do navegador e não é sincronizada. Guarde um backup antes de atualizar ou desinstalar.

**Arquivos → Exportar Tree atual** cria uma cópia JSON com a extensão .palmtree. A versão beta ainda usa o mesmo esquema do editor web. Abrir pelo sistema operacional importa uma nova cópia, sem sobrescrever o original. O limite de abertura pelo launcher é 128 MB. O sistema pode pedir que você escolha o aplicativo padrão.

A execução é local. Fontes externas opcionais dependem das alternativas instaladas. Links HTTP(S) abrem no navegador externo mediante confirmação. A consulta de atualizações só é iniciada pelo usuário.

## Atualizar pelo launcher

A Beta 8 obtém a Beta 9 em **Biblioteca → Verificar atualizações**. Essa migração ainda usa o instalador completo. A associação .palmtree, o perfil local do Electron e a origem palm://app permanecem. Faça backup antes de atualizar.

No Windows, a partir da Beta 9, a consulta inicial seleciona a versão mais nova compatível. O download começa em segundo plano. O botão **Reiniciar agora** solicita o salvamento e inicia a instalação silenciosa. **Atualizar ao fechar** agenda a mesma operação sem reabrir o programa imediatamente. Se o salvamento falhar, a janela continua aberta. Na próxima inicialização o aplicativo procura a Tree salva na biblioteca. No Linux o instalador DEB mantém o fluxo com confirmação pelo sistema.

O feed aponta para a tag pública exata no GitHub. O electron-updater compara os mapas de blocos e lê a cópia instalada em `%LOCALAPPDATA%/palm-tree-updater/installer.exe`. Caso não possa reutilizar os dados, faz download completo. A validação combina SHA-512 do manifesto e SHA-256 do GitHub. Depois de uma interrupção, abra novamente o programa e consulte atualizações. Arquivos completos em cache podem ser reutilizados. Transferências parciais podem recomeçar.

## Recuperação e assinatura

Se a primeira inicialização após uma instalação não chegar à biblioteca, a próxima tentativa oferece restaurar a versão anterior quando houver instalador de recuperação. O aplicativo valida novamente a cópia com o GitHub antes de abrir o instalador. Isso exige internet. Se o próprio executável não iniciar, baixe manualmente a versão anterior em Releases. Restaurar o aplicativo não restaura versões anteriores das Trees.

O fluxo aceita os segredos de Actions `WIN_CSC_LINK` e `WIN_CSC_KEY_PASSWORD` e a variável `PALM_PUBLISHER` com o titular do certificado Authenticode. Com a identidade configurada, a assinatura é obrigatória no build. Sem credenciais, os instaladores continuam sem assinatura. Os hashes detectam corrupção e não comprovam a identidade do editor.

## Reproduzir os pacotes

Use Node 22.12+, npm, Python 3 e Pillow. Execute na raiz do projeto. Use Windows x64 para gerar NSIS ou Debian x64 com curl, unzip e dpkg-dev para gerar DEB.

```sh
npm ci
npm ci --prefix desktop --ignore-scripts
npm run build
node --test desktop/update-test.cjs desktop/windows-update-test.cjs
npx playwright test launcher.spec.ts
# Windows
python desktop/build.py win32 cache dist-packages
# Linux
python3 desktop/build.py linux /tmp/palm-cache dist-packages
dpkg-deb -x dist-packages/PalmTree-amd64.deb /tmp/palm-check
node desktop/smoke.cjs /tmp/palm-check/opt/palm-tree/palm-tree
node desktop/update-smoke.cjs /tmp/palm-check/opt/palm-tree/palm-tree
node desktop/staged-smoke.cjs /tmp/palm-check/opt/palm-tree/palm-tree
```

O teste Electron precisa de uma sessão gráfica Linux e usa um perfil temporário. A automação Playwright não valida o sandbox do sistema instalado. Antes da versão estável, testar em máquinas limpas a instalação, os atalhos, o duplo clique, a atualização e a desinstalação com preservação da biblioteca. Validar assinatura e distribuição separadamente.

## GitHub Releases

O fluxo `.github/workflows/desktop.yml` empacota o commit da tag, executa os testes unitários e publica os instaladores com o arquivo de integridade. Uma tag com sufixo como `-beta.2` gera uma pré-release. A automação não atualiza as instalações existentes.

1. Após aprovação, atualize a versão em `desktop/package.json` e revise o texto da interface e as notas de lançamento. O empacotamento deriva as versões do NSIS e do DEB desse arquivo.
2. Publique o commit e envie uma tag correspondente à versão com prefixo `v`. O fluxo também aceita execução manual em Actions → Publicar Palm Tree Desktop com o nome de uma tag existente.
3. Confira os cinco anexos, incluindo latest.yml e o .blockmap, em Releases. Compare os arquivos com o SHA-256 da mesma release, pois compilações locais podem ter hashes diferentes. Uma release existente não é substituída automaticamente.

## Desempenho da beta 4

O índice local de recentes guarda metadados em `summary:<id>` na mesma transação da Tree. A primeira abertura de uma biblioteca antiga pode demorar enquanto o app lê os registros para montar o índice. A galeria completa e o backup ainda carregam os projetos completos.

Com o servidor local na porta 3000, execute `node tests/launcher-images.mjs` para medir quatro aberturas com 32 Trees ilustradas. Na beta 7, as miniaturas visíveis também solicitam imagens. No modo compacto, a abertura não lê bancos de imagens.

O workflow publica diretamente em nycolasrc/palm-tree. A beta 5 aponta para outro endereço e precisa ser substituída manualmente pela beta 7.
