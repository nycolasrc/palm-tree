# Plano de entregas do Palm Tree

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

O zoom adia efeitos de desfoque e brilho até o movimento terminar. A câmera evita repintar a camada de desenho vazia. A web e o launcher usam o mesmo editor. As medições em Linux estão no guia do desktop. O próximo passo proposto, após aprovação, é medir a fluidez no Windows com aceleração gráfica e a Tree de uso diário.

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

## Ajustes de foto de fundo

Temas e Aparência compartilham os oito controles de foto, com prévia, persistência no dispositivo e restauração independente. O brilho passou a permitir valores acima de 100%. Os efeitos ficam isolados na camada de fundo do quadro. A preferência continua comum a todas as Trees.

## Preenchimento das formas e prévias de estilo

O editor compartilha a sombra de texto, o degradê linear com dois a cinco pontos e a prévia de linhas, setas, bordas e cores entre web e desktop. O efeito de vidro passou a ser opcional no tema Glass. Formas geométricas guardam o degradê na Tree e o reproduzem nas miniaturas e exportações. Cartas, notas e ícones mantêm seus preenchimentos próprios. A sombra vale para o objeto inteiro.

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


## Desktop 1.0.0-beta.16 · pacote das Betas 13 a 16

- **13** — auditoria reproduzível e criação adiada dos editores de nós simples distantes.
- **14** — base SQLite local, blocos comprimidos e migração sem apagar a biblioteca IndexedDB.
- **15** — oito revisões por Tree, três backups diários e recuperação por cópias.
- **16** — reaproveitamento de imagens no disco, descarregamento fora da câmera e preparação para exportação.

[Auditoria e detalhes técnicos](BETAS-13-16.md). Antes de ampliar a escala, medir bibliotecas grandes com imagens reais no Windows e avaliar gravação direta sem duplicar o IndexedDB. Próxima etapa sujeita a aprovação — Beta 17, abas e múltiplas janelas. A coordenação das revisões entre janelas ainda precisa ser projetada.

## Desktop 1.0.0-beta.12 · Fundo pessoal

themes.js guarda uma cópia WebP estática de até 3840 px no maior lado em IndexedDB palm-appearance. A preferência local é separada do documento e do histórico. Os testes em themes.spec.ts cobrem arquivo inválido, troca, pausa, reabertura e remoção. Limpar dados do perfil apaga a preferência. Próximo passo opcional após aprovação — ajuste de posição e luminosidade.

## Desktop 1.0.0-beta.11 · Espaço

Terceiro tema com arte local space.webp, incluída por vite.config.ts e servida pelo protocolo palm. A imagem cobre a janela com recorte conforme a proporção da tela. Validar desempenho em Trees grandes antes de considerar efeitos animados, mediante aprovação.

## Desktop 1.0.0-beta.10 · Revisão do Glass

Superfícies compartilhadas em themes.css para menus, busca, portais, controles de imagem, tabelas e gráficos. O desfoque é aplicado aos painéis externos, sem filtros por nó ou célula. Os testes de tema cobrem seleção, persistência, tela estreita e transparência reduzida. Próxima validação sugerida após aprovação — medir o custo de composição no Windows com Trees grandes e comparar os temas.

## Desktop 1.0.0-beta.9 · Atualizações diferenciais

No Windows, electron-builder gera NSIS, mapa de blocos e metadados. O electron-updater baixa em segundo plano usando a release pública selecionada. O salvamento precede a instalação silenciosa. A primeira abertura recupera a Tree pelo identificador local. O retorno à versão anterior exige confirmação e uma cópia íntegra. O Linux preserva o fluxo DEB.

Próximos passos sujeitos a aprovação — configurar certificado Authenticode do mantenedor, medir os bytes reais entre duas versões públicas com mapa de blocos e testar recuperação de falhas anteriores à inicialização do processo principal. A validação de integridade por hash continua independente da assinatura do editor.

## Desktop 1.0.0-beta.8 · Temas

Padrão e Glass disponíveis na biblioteca e no editor. A preferência local usa `palm-theme-v1`. O seletor e a paleta ficam em themes.js e themes.css. Testes em tests/e2e/themes.spec.ts. Próxima etapa sugerida para aprovação — validar contraste e desempenho no Windows em Trees grandes antes de expandir o catálogo.

## Desktop 1.0.0-beta.7 · Biblioteca ao iniciar

A biblioteca substitui a tela de início. O cabeçalho reúne a criação por **+** e a consulta de atualizações. Exportar Tree atual fica em Arquivos. A abertura adia a montagem do quadro e lê os bancos de imagens conforme as miniaturas aparecem. Próximo passo sugerido para aprovação — medir o consumo de memória em bibliotecas grandes no Windows.

## Desktop 1.0.0-beta.6 · Canal público unificado

Atualizações pelo repositório original, tela cheia e seleção de nós visíveis. O instalador Windows aguarda a liberação do executável antes da extração. Próximos passos incluem validar no Windows com o editor aberto e assinar os instaladores.

## Editor · Tela cheia

F11 e Alt + Enter alternam a tela cheia no navegador e no desktop. O comando de nó conectado passou para Alt + Shift + Enter.

## Editor · Seleção de nós visíveis

O menu de nó seleciona os nós comuns que intersectam a área atual do quadro. O teste em editor.spec.ts cobre zoom, deslocamento, grupos e camadas ocultas.

## Desktop 1.0.0-beta.5 · Atualização sem login

Consulta silenciosa no início e download por clique.

## Desktop 1.0.0-beta.4 · Recentes e miniaturas

Entregue o índice de recentes com recuperação para bibliotecas antigas. O launcher adia a leitura das imagens até a escolha da Tree. A galeria inicia uma miniatura por quadro, com até duas em andamento.

Próximo passo sujeito a aprovação — carregar projetos da galeria completa por demanda e medir o consumo de memória com fotos grandes no Windows.

A ordem considera risco de perda de dados, dependências entre ferramentas e impacto no uso diário. As versões 0.11, 0.12, 0.13, 0.14, 0.15 e 0.16 foram entregues. A v0.17 começou com os modelos locais. Cada versão seguinte precisa de aprovação explícita. Os números entre parênteses remetem à lista de pedidos. Os exemplos e metas orientam os testes e podem mudar.

## v0.11 · Estabilidade e recuperação

- Validar a Tree antes de substituir o último projeto aberto. Validar uma versão antes de restaurá-la. Preservar a opção de baixar o original.
- Identificar a Tree e a versão inválidas em um backup. Recusar restaurações parciais e aceitar projetos antigos sem histórico.
- Isolar registros ilegíveis na busca e nas referências de Links. Testar os fluxos com dados danificados em perfil separado.

## v0.12 · Desempenho

1. **Medir primeiro** (59, 119). Criar Trees pequenas, médias e grandes com imagens e desenhos. Registrar equipamento, navegador e resultados antes e depois. Em Mais opções, oferecer monitor desligado por padrão com FPS, objetos, conexões, pontos desenhados, memória estimada, tamanho da Tree e tempos de salvamento e renderização.
2. **Renderizar a área visível** (1). Aplicar viewport culling a objetos, imagens, traços e conexões. Manter fios que atravessam a tela mesmo com as duas pontas fora dela. Conferir que busca, seleção, enquadramento, miniaturas e exportação ainda considerem todo o conteúdo pertinente.
3. **Salvar alterações** (2). Evitar reprocessar imagens grandes ao editar texto. Testar migração, falha de gravação, histórico, recuperação em duas abas e compatibilidade com JSON e backup antes de mudar o armazenamento.

Metas propostas para o equipamento de referência — 60 FPS ao navegar e desenhar, resposta das ferramentas abaixo de 50 ms, latência do traço abaixo de 30 ms, abertura de Tree pequena em menos de 1 s e média em menos de 3 s. Procurar eliminar pausas perceptíveis ao salvar. A [comparação inicial](DESEMPENHO.md) cobre navegação, renderização e salvamento. Ainda falta medir a latência de entrada das ferramentas e do desenho em dispositivos reais.

## v0.13 · Precisão e manipulação

Entregue. Consulte o [guia de uso](../README.md#precisão-e-guias) e os [testes de interação](../tests/e2e/precision.spec.ts).

- Guias temporárias para centros, bordas, tamanhos iguais e espaçamento uniforme. Permitir suspender o encaixe por tecla modificadora. Incluir régua e guias personalizadas (63, 91, 92).
- Alinhar à esquerda, centro, direita, topo, meio e base. Distribuir nos dois eixos e igualar dimensões (64).
- Duplicar com Alt e arraste, girar, espelhar nos dois eixos, editar tamanho numérico e mostrar dimensões durante o gesto (71–75). Conferir grupos, imagens bloqueadas, fios e desfazer.

## v0.14 · Tipografia e estilos

Entregue. Consulte [Tipografia e estilos](../README.md#tipografia-e-estilos) e os [testes de interação](../tests/e2e/editor.spec.ts).

- Trechos em títulos, corpos, formas e textos livres, com prévia, atalhos, ajuste automático e exportação. O texto simples continua no JSON, com estilos opcionais em `textRuns` e `titleRuns`.
- Cópia de estilo, pincel e combinações nomeadas (69). Preferências locais por ferramenta (66). As listas inserem marcadores literais. Os favoritos ficam neste navegador.
- Recuperação de edições pendentes na mesma aba, limitada à cota da sessão e à mesma revisão salva. O lápis registra pontos isolados e aceita Esc para cancelar o traço em andamento.

## v0.15 · Conexões e vetores

Entregue. Consulte o [guia de uso](../README.md#conexões-e-vetores) e os [testes de vetores](../tests/e2e/vectors.spec.ts).

- Linhas independentes, setas, tracejado, espessura, cor e edição de pontos e segmentos (83). O desvio automático usa rotas ortogonais candidatas. Em áreas densas pode ser preciso ajustar manualmente.
- Caneta Bézier com alças editáveis (94). A Tree pode conter apenas caminhos. O editor inclui essas linhas nas camadas, na seleção e nas exportações. Grupos e frames de linhas livres ficam para uma revisão posterior.

Na revisão 0.15.1, links web e atalhos entre Trees ganharam destaque azul e itálico. A barra acompanha o vínculo sem substituir a cor salva do nó. PNG e PDF mantêm a aparência dos links web, sem navegação interativa.

## v0.16 · Criação e estudo

Entregue. Consulte o [guia de uso](../README.md#criação-e-estudo) e os [testes de criação](../tests/e2e/creative.spec.ts).

- Cartas redimensionáveis com texto, desenho e imagem por face (3). A exportação visual mostra só a face atual. JSON e backup preservam ambas.
- Marca-texto com cor, largura, opacidade, ponta redonda ou quadrada e reta com Shift (81). Traços distintos se sobrepõem. Um modo sem acúmulo fica para revisão futura.
- Notas adesivas com sombra opcional, texto, cores, conexões e conversão em nó (82).
- 24 ícones originais locais, busca por categoria e nome, cor e espessura (88). Novas formas, polígonos regulares de 3 a 24 lados e cinco máscaras reversíveis para imagens (93, 95).

A revisão 0.16.1 acrescenta prévia temporária de espessura nas linhas selecionadas. A ponta da seta usa o ângulo de chegada e a borda visível do objeto, aproximada pela sua caixa de seleção. O mesmo cálculo vale para o quadro e as exportações.

A revisão 0.16.2 reúne controles da seleção, lápis e laser numa barra flutuante animada. O alinhamento fica salvo no navegador e não acompanha a Tree exportada. Em telas estreitas os controles podem ocupar mais de uma linha sobre o quadro.

A revisão 0.16.3 adiciona losangos às duas faces e move o botão de virar para fora da carta. Cartas novas usam cinza e verde. As cores já salvas são preservadas. Cada face guarda um enquadramento independente, limitado à área da imagem para manter espaço para o texto. Miniaturas, PNG e PDF reproduzem o enquadramento da face visível.

Na revisão 0.16.4, as cartas giram em 3D durante 520 ms. Com animações desativadas a troca é imediata. O histórico e a exportação registram a face de destino desde o clique, inclusive durante o giro.

Na revisão 0.16.5, a frente das cartas usa pontos cinza e o verso mantém os losangos. O padrão acompanha a face visível no quadro, nas miniaturas e nas exportações.

Na revisão 0.16.6, a frente fica lisa e os losangos continuam exclusivos do verso, inclusive nas miniaturas e exportações.

## v0.17 · Produtividade

Entregue na v0.17.0 (84) — modelos locais com nome, miniatura, exclusão e inserção por clique ou arraste entre Trees. IDs novos, fios internos remapeados, Links preservados e fios externos descartados. O teste components.spec.ts verifica persistência, arraste, conexões e desfazer. Ainda falta integrar os modelos ao backup.

Entregue na v0.17.1 (86) — testes em tests/e2e/tables.spec.ts cobrem histórico, colagem tabulada, download e persistência em modelos. Limite de 50 × 50, texto simples por célula.

- Tabelas com edição de linhas e colunas, mesclagem, cores por célula, alinhamento, redimensionamento, colagem do Excel e exportação CSV (86).

Entregue na v0.17.2 (87) — tabela na barra superior e tarefas em nós e notas com contador, progresso e reordenação dentro da lista. Revisão visual com progresso compacto e ações contextuais por linha. Testes em tests/e2e/tasks.spec.ts.

Correção 0.17.2 — filtro de modelos por Tree, objetos novos com estilo padrão sem herança automática, inclusive dentro da mesma Tree e acesso aos modelos antigos por Todos os modelos. Cobertura em components.spec.ts.

Revisão da tabela em 0.17.2 — cabeçalho opcional, eixos fixos, arraste, cópia tabulada e navegação pelo teclado. Tabelas anteriores sem o campo header mantêm a primeira linha comum.

Edição direta em 0.17.2 — clique simples no quadro, barra superior sincronizada, botão Editar tabela para opções avançadas, colagem e histórico. As barras de seleção e escrita ficam lado a lado, escrita à esquerda e formatação à direita, com rolagem horizontal dos controles em telas estreitas. A partir da 0.17.2.1 a barra aceita fórmulas.

Correção de tabelas — estilo por célula ou tabela selecionada. O ResizeObserver redesenha a grade no tamanho real e o texto usa escala uniforme. O teste B2 verifica cores na exportação e proporção após redimensionar.

Seleção de intervalos no quadro por arraste, com cópia tabulada, formatação e limpeza de valores. A alça de seis pontos move a tabela. A seleção e a célula ativa acompanham os cantos arredondados da grade.

Prévia de tabelas — estilos temporários sobre uma cópia visual e miniatura recolhível no editor completo. O teste de prévia verifica que cancelar não altera o documento.

Entregue em 0.17.2.1 — interpretador local em formulas.js. Células novas com expressão usam calc=true e text guarda o original. Resultados são derivados, sem persistir caches. Testes em tests/e2e/formulas.spec.ts.

Entregue em 0.17.2.2 A — clique seleciona, duplo clique ou F2 edita, referências pelo mouse, Alt + Enter e preenchimento com Ctrl + Enter. Ver tables.js e tests/e2e/formulas.spec.ts.

Entregue em 0.17.2.2 B — referências coloridas na barra e alças na grade durante a edição, com F4 para travar linhas e colunas. A paleta se repete após seis cores. Referências idênticas compartilham o contorno e o arraste edita a primeira ocorrência. As alças ficam limitadas à tabela atual. Os testes em tests/e2e/formulas.spec.ts cobrem os dois editores.

Entregue em 0.17.2.2 C — botão fx e sugestões nas células e barras de ambos os editores. A busca local por prefixo ignora acentos e cobre as 12 funções existentes. A lista mostra a assinatura e a descrição. Não há consulta externa nem avaliação de novas funções. Testes em tests/e2e/formulas.spec.ts.

Revisão 0.17.2.2 C.1 — os eixos da tabela no quadro permitem inserir antes ou depois de cada linha ou coluna. Mantêm o limite de 50 por eixo e bloqueiam inserções que dividiriam células mescladas. As alças de referências têm prioridade sobre os cantos e portas da tabela. Testes de arraste, inserção, referências e histórico em tests/e2e/tables.spec.ts.

Revisão 0.17.2.2 C.2 — identificadores flutuantes sem fundo, visíveis no quadro mesmo sem seleção. Os botões de inserção aparecem durante a interação. Os identificadores ficam fora das exportações.

Revisão 0.17.2.2 C.3 — duplo clique no número seleciona a linha inteira e na letra seleciona a coluna inteira em ambos os editores. A seleção se expande para incluir células mescladas por inteiro.

Revisão 0.17.2.2 C.4 — confirma a cor e o tamanho antes de encerrar a seleção. As transformações de texto percorrem o intervalo e ignoram fórmulas. O espaçamento entre linhas é aplicado às células selecionadas. Testes em tests/e2e/tables.spec.ts cobrem clique fora, histórico e estilos.

Revisão 0.17.2.2 C.5 — cópia interna com coordenadas de origem e texto tabulado para outros programas. A colagem externa usa a primeira célula do destino como origem quando faltam coordenadas. Intervalos incompatíveis ou que cruzam mesclas são recusados antes de alterar os valores. As bordas são desenhadas dentro das células. Testes de cópia horizontal e vertical e de pixels em tests/e2e/tables.spec.ts.

Revisão 0.17.2.2 D — AutoSoma, preenchimento por arraste com referências relativas e absolutas, indicadores de erro e ajuste manual ou automático pelas bordas das letras e dos números no quadro e no editor. Durante o arraste, a grade acompanha o ponteiro. Esc cancela e a confirmação no quadro cria uma única etapa para desfazer. O botão + e os comandos de inserção no editor copiam a dimensão e os estilos da origem, sem duplicar dados ou fórmulas.

**Shift + arraste** uniformiza todas as larguras ou alturas no quadro e no editor. **Shift + duplo clique** na borda mede o conteúdo de cada coluna ou linha separadamente. No quadro, Ctrl+Z desfaz o ajuste em uma etapa.

A seleção por clique e arraste nos cabeçalhos funciona nos dois sentidos. Delete e a lixeira removem os eixos selecionados pelos cabeçalhos. Seleções iniciadas dentro da grade preservam a estrutura e a formatação ao limpar os valores. O editor também aceita Delete nos cabeçalhos. A tabela deve manter ao menos uma linha e uma coluna. Separe as células mescladas afetadas antes de excluir.

Limites — largura mínima de 48 px e altura mínima de 28 px, sem máximo fixo no editor. O botão de quebra automática fica ao lado de Itálico ao selecionar células ou a tabela inteira pelos seis pontos. A quebra considera a largura disponível e amplia a linha ao ser ativada. Dimensões muito grandes dependem da capacidade de renderização do navegador. O ajuste ignora células mescladas que atravessam o eixo medido. A alça evita áreas mescladas.

Revisão 0.17.2.3 — formatos por célula no menu 123, aplicáveis a intervalos, eixos e tabela inteira. Inclui agrupamento, 0 a 12 casas decimais, R$, US$, €, porcentagem, datas, horários, automático e texto simples. O quadro, a prévia e o CSV usam o resultado exibido. As fórmulas e a AutoSoma usam valores sem arredondamento de exibição. A troca de células e cabeçalhos na mesma tabela atualiza a barra de fórmulas sem repetir a animação de abertura.

Limites — convenção pt-BR, datas em dias desde 30/12/1899 e horários em frações de dia. A moeda selecionada define o símbolo sem conversão cambial. Texto simples desativa a interpretação de fórmulas. Entradas literais iniciadas por igual continuam literais ao mudar de formato até serem editadas.

Revisão 0.17.2.4 — séries por arraste, Ctrl para repetir, prévia, duplo clique até o último vizinho contíguo, Ctrl+D, Ctrl+R e resumo de seleção no canto inferior direito do quadro e na área de informações do editor. A barra flutuante permite mesclar e separar células, preservando os dados ocultos.

O editor de tabelas organiza arquivos, formatação e estrutura em grupos. Importação local de CSV e TSV com prévia, detecção de separador e destino por célula ou substituição integral. Limites de 5 MB, 50 linhas e 50 colunas. Para arquivos XLSX, exporte a aba no Excel como CSV UTF-8. A importação não executa fórmulas.

Limites — progressões de passo constante, datas em dias, nomes de meses e dias da semana em português e sufixos numéricos. Padrões desconhecidos são repetidos. A extensão permanece dentro da tabela e evita mesclas. O resumo utiliza os valores internos sem converter moedas.

Revisão 0.17.2.5 — nomes opcionais e únicos por Tree, referências como `Vendas!B2:B10`, renomeação e diagnóstico de ciclos. PROCX exato, MÉDIASE, MED, ABS, PRODUTO, E, OU e NÃO. Testar renomeação, persistência, referências ausentes e ciclos.

Revisão 0.17.2.5 A e B — seleção de intervalos externos no quadro, cores por origem, sugestões de nomes, ajustes de linhas e colunas, exemplos no fx, argumentos ativos, mensagens de erro e barra expansível. Validar seleção sem perda de foco, cancelar e desfazer mudanças estruturais, fórmulas aninhadas e edição longa. No editor modal, usar as sugestões ou digitar referências externas.

Revisão 0.17.2.6 — painel Dados com prévia, regras de destaque por célula, filtros combinados por coluna e ordenação por uma coluna. A visão não altera a grade original. O quadro e o CSV seguem a projeção de linhas de project() em tables.js. Verificar recálculo, cabeçalho, células vazias, persistência, desfazer, exportação e clique na linha original em tests/e2e/data.spec.ts. Mesclas impedem filtrar e ordenar. A edição direta com filtros foi restaurada na correção descrita abaixo.

Complementos 0.17.2.6 A–D publicados em conjunto

- A — intervalos inclusivos, duplicados, regras com fórmulas relativas e absolutas, edição e prioridades por seleção.
- B — escalas verde e de temperatura, barras de magnitude e ícones por faixa.
- C — exibir e ocultar eixos na visão, fixar a linha de cabeçalho no editor e remover duplicatas com confirmação no painel.
- D — vínculo a uma célula pelo quadro em nós, textos, formas e indicadores independentes. Um vínculo por destino, sem substituir o conteúdo original. Os modos são valor, barra e semáforo.

Testar em tests/e2e/advanced-data.spec.ts e tests/e2e/data.spec.ts. A edição mostra as linhas originais, mesmo quando ocultas na visão. A remoção de duplicatas considera toda a grade. O painel lista regras da primeira célula da seleção e usa a primeira regra válida. Para a 0.17.9, revisar desempenho em grades grandes e ampliar cobertura de exportação.

Correção 0.17.2.6 — edição direta, números, letras e barra de fórmulas continuam disponíveis na visão filtrada e ordenada. A posição visível é mapeada para o endereço original. A edição mantém a linha no lugar até a confirmação. Validar na suíte data.spec.ts a navegação, a colagem que pula colunas ocultas, a edição de um valor filtrado e a abertura explícita do editor. Na revisão 0.17.9 avaliar arraste sobre intervalos não contíguos e alça de preenchimento com filtros.

Revisão de interface 0.17.2.6 — barra contextual com seis atalhos. A galeria usa uma camada temporária sobre o quadro e só grava ao confirmar. O filtro rápido compara o valor exibido. A visão filtrada usa as alças de axisSizer com índices originais, medidas visíveis e ajuste ao conteúdo. Conferir em tests/e2e/quick.spec.ts a prévia, Esc, desfazer, filtros, vínculos em tela estreita e redimensionamento com eixos ocultos.

Correção da 0.17.2.6 — Cabeçalhos compartilhados com a grade filtrada, inserção por **+**, seleção múltipla e alça de preenchimento na ordem visível. A mesclagem ainda exige limpar a visão.

Correção da 0.17.2.6 — Selecionar um intervalo mantém os atalhos alinhados e visíveis, sem barra de rolagem. Em janelas menores, o botão **Aa** reúne os controles de formatação.

## 0.17.2.7 · Gráficos e visualização de dados · entregue

Correção de bordas — O CSS usa --card-radius nos cartões. O canvas desenha o perímetro de tabelas e gráficos sem um segundo traço no elemento pai. Manter alças e portas fora do recorte. Conferir tests/e2e/borders.spec.ts em conjunto com os testes de tabelas, gráficos e tarefas.

Complemento de formatação condicional — conditionals.js define as 12 escalas e 20 conjuntos de ícones usados pela galeria e pelo desenho das células. Os identificadores das opções ficam em rule.op. Preservar esses nomes ao migrar Trees. As faixas dos ícones são automáticas. tests/e2e/quick.spec.ts verifica prévias, persistência, combinação de regras e limpeza seletiva.

Correção de formatação — O desenho usa a tipografia, o alinhamento e as cores do nó no quadro, no editor e na exportação. A barra exibe até quatro seletores numerados. O editor permite colorir todas as fatias da rosca. chart.colors usa c para colunas e r para linhas, com índices originais ajustados na inserção e exclusão de eixos. Testar a persistência e ocultação da primeira coluna numérica em charts.spec.ts. A visibilidade do título fica em chart.hideTitle para preservar os gráficos antigos.

- O atalho de gráfico usa a tabela inteira ou o intervalo selecionado. Colunas e linhas aceitam até quatro séries. A rosca usa a primeira série não negativa e exibe até oito itens na legenda.
- charts.js desenha a prévia, o nó e a exportação. A propriedade chart guarda origem, intervalo e opções. Sheets.chartGrid fornece os valores calculados e a visão filtrada. A edição é por duplo clique.
- Validar em tests/e2e/charts.spec.ts a atualização por fórmula e filtro, histórico, restauração, cancelamento e exportação. Conferir a barra compacta em quick.spec.ts.

## 0.17.9 · Revisão das tabelas e gráficos · entregue

Complemento de gráficos · O editor inicia em Auto na criação. A detecção usa valores calculados e textos da seleção, inclusive após transposição. Reconhece categorias de texto, títulos como Ano e Código e anos entre 1900 e 2100 sem título. Valores ambíguos podem exigir ajuste manual. Salvar mantém os campos labels e header e reabrir preserva a interpretação. Validar intervalos parciais, dispersão e edição em tests/e2e/charts.spec.ts.

- A · Correções de dados. As referências relativas na área de transferência usam as posições originais. Ctrl+D segue a ordem visual. O editor protege intervalos descontínuos e o histórico funciona depois de limpar filtros.
- B · Edição. Seleção com Shift, Ctrl ou Cmd, filtros nos cabeçalhos, menu contextual, colagem especial, pincel e ajuste de dimensões.
- C · Formatação condicional. Limites por valor, percentual ou percentil, faixas e ícones personalizáveis, barras negativas e regras estatísticas. O gerenciador permite consultar a tabela, reordenar, duplicar, desativar e mudar o intervalo. Preservar os IDs compartilhados pelas células de uma regra.
- D · Gráficos. Dez tipos, prévias, paletas, intervalo editável, transposição, nomes e ordem das séries, eixos, legenda e rótulos. A métrica de pizza e rosca continua vinculada à origem mesmo se ficar oculta.
- E · Integração. Destaque nos dois sentidos entre célula e ponto, dica com valor formatado e acesso direto aos ajustes.
- F · Desempenho e regressões. Reaproveitar o cálculo da grade nas prévias do mesmo diálogo e a transformação de coordenadas por desenho. Validar em tests/e2e/review179.spec.ts, inclusive grade 50 × 50, junto com charts, quick, data e advanced-data.

Manter o limite de quatro séries, a proteção de áreas descontínuas e a compatibilidade com as Trees anteriores. A colagem especial é interna. O teste de 2.500 células verifica desenho e reutilização de resultados, sem garantir uma taxa de quadros específica.

## Próximas etapas

A v0.19.0 reúne as quatro etapas de Folhas. A numeração seguinte se refere ao [plano de desempenho e continuidade](PLANO-DESEMPENHO.md). Cada nova implementação depende de aprovação.

- **0.19.1 entregue** — navegação, zoom, guias, menus e atualização de conexões. [Medições e limites](DESEMPENHO.md).
- **0.19.2 entregue** — grade espacial para conexões, montagem dos controles dos nós por visibilidade e [testes com 5.000 nós](DESEMPENHO.md#v0192--virtualização).
- **0.19.3 entregue** — reuso de capturas e imagens no salvamento, recuperação durante a gravação e recálculo por tabela. [Medições e limites](DESEMPENHO.md#v0193--salvamento-e-recálculo).
- **Complemento da 0.19.3 entregue** — seletor múltiplo e arraste de imagens locais. O lote entra em grade na camada ativa e pode ser desfeito de uma vez. Validar importação parcial, zoom, troca de Tree e reabertura em `tests/e2e/image-import.spec.ts`.
- **0.19.4 entregue na Cloud** — [testes de carga e estabilidade](CARGA-0194.md) até 10.000 nós, lotes de imagens e recuperação durante 30 minutos. A repetição em máquina física segue pendente.

- **0.19.4.1 entregue** — [virtualização de nós simples](DESEMPENHO.md#v01941--virtualização-de-nós) nos dois eixos e no zoom. A partir de 128 nós elegíveis, a câmera controla a montagem com margem de 240 px. Em cenas médias a montagem se adapta à concentração de nós. Conteúdo especializado permanece conectado. O próximo passo de produto é a v0.19.5, sujeita a aprovação.
- **Complemento da 0.19.4.1 entregue** — Formas personalizadas com os formatos das Folhas, 12 modelos de cartas frente e verso, medidas livres, rotação e prévia no quadro. O marca-texto permanece no lápis.
- **Editor de imagens das cartas entregue** — Fit, Inteira e Exata por face (inclusive na exportação), movimento livre, zoom pelo cursor e rotação. Preservar a moldura antiga quando não houver photoView.fit.
- **Lápis compartilhado entregue** — O ícone de carta com ✓ conclui o desenho. A carta usa os controles e a renderização do lápis do quadro. Os traços permanecem em coordenadas relativas por face. Manter suporte aos traços antigos sem estilo e restringir a borracha e a limpeza à face ativa.
- **Valores exatos nos gráficos entregues** — Ícone de gráfico para exibir valores na seleção, prévia na criação, comparação por categoria e exportação dos rótulos. Manter os dados numéricos separados do texto formatado da tabela.

Adiados — v0.18, minimapa, Kanban, PROCV, PROCH, PROCX, SOMASES, CONT.SES e MÉDIASE.

## v0.19.0 · Folhas e apresentações · entregue

Biblioteca da v0.19.0 — O controle de miniaturas usa um ícone de grade e mantém a preferência de tamanho. library.js atualiza os caminhos de pastas e as revisões das Trees em uma única transação IndexedDB. Manter os IDs, os anexos e o histórico. A preferência de visualização aceita o antigo campo list. As prévias simplificadas incluem Folhas. Validar em tests/e2e/library.spec.ts a movimentação de subpastas, conflitos de nomes, reabertura, busca e navegação em tela estreita.

Interface da v0.19.0 — a borracha do lápis usa um traço e a universal usa um brilho. Os atalhos continuam E e Shift+E.

Guias da v0.19.0 — precision.js compartilha referências entre itens visíveis, Frames, linhas livres e Folhas com limites ativos. Ao mover um contêiner, excluir os objetos e as Folhas que se deslocam com ele. Na criação de formatos fixos encaixar a origem sem mudar as dimensões. As conexões vinculadas continuam seguindo as portas. Cobertura em folhas.spec.ts, precision.spec.ts e vectors.spec.ts.

Seletores da v0.19.0 — style.css aplica o tema aos menus simples com suporte a base-select. pages-ui.js usa as dimensões dos formatos para desenhar as miniaturas. Preservar a seleção nativa em navegadores sem suporte e conferir teclado e telas estreitas em folhas.spec.ts.

Ajuste de qualidade da v0.19.0 — pages-ui.js escolhe até 3× em Auto e divide o limite de 64 megapixels entre as páginas de PDFs combinados. A largura manual precede a escala. export.js usa até 3× para a Tree e calcula o tamanho físico com a escala efetiva. O PDF continua rasterizado. Validar dimensões do PNG, MediaBox do PDF e largura manual em tests/e2e/folhas.spec.ts.

A suíte de Chromium em `tests/e2e/folhas.spec.ts` cobre criação, histórico, reabertura da Tree, recorte, formatos de exportação, navegação e tela cheia. O SVG ainda usa camadas rasterizadas. No HTML, a visão geral do quadro exige inclusão explícita.

Folhas e Apresentações têm botões próprios na barra superior e usam os diálogos do editor. Borda e fundo reutilizam a paleta compartilhada com prévia e cancelamento. O nome da Folha mantém uma folga acima da borda ao mudar o zoom. As Folhas delimitam regiões do quadro e coexistem com os Frames atuais. Documentos antigos podem omitir o livro de Folhas.

Validação local da v0.19.0 no Cloud com Chromium 156 — compilação TypeScript, 18 testes unitários e 172 testes Playwright aprovados. O ensaio isolado de desempenho com 400 nós, conexões, traços e imagens abriu em 451 ms e registrou 10 fps durante a navegação. A inserção de conexões em lote reduziu o tempo de abertura. A fluidez de Trees densas ainda precisa melhorar. Os tempos variam conforme a máquina e a carga.

Números históricos do planejamento de Folhas, já entregues juntos na v0.19.0. Não reimplementar estes itens.

- 0.19.1 — criação de Folhas.
- 0.19.2 — gerenciamento de Folhas com miniaturas, dimensões, busca, caixas de seleção e ações em lote.
- 0.19.3 — exportação individual e coletiva.
- 0.19.4 — apresentações, transições e movimentação da câmera. A sequência de miniaturas aceita arraste e mantém a ordem das Folhas. Há slides em branco, cópias independentes, notas, início no slide atual e tela preta. A navegação pelas setas preserva a câmera do editor.

## v0.19.5 · Planejada

- Blocos, documentos, propriedades e bancos de dados inspirados no Notion.

## v0.20 · Arquitetura e portabilidade

- Consolidar a divisão gradual de app.js por responsabilidade e a migração TypeScript iniciada na v0.7.5. Unificar estado, comandos, atalhos, seleção e histórico (113–117).
- Planejar o pacote compactado .palmtree com manifest.json, tree.json, thumbnail.webp, assets/ e attachments/. Incluir anexos locais, preservar importação e exportação JSON e testar portabilidade entre computadores (100, 126).
- Ao longo das entregas, ampliar testes visuais e de desempenho, automatizar verificações no GitHub Actions, manter histórico, versionamento semântico e auditoria de dependências (118–123). Conferir contraste, teclado e leitores de tela (125).

## v1.0 · Instalação, uso offline e abertura do código

- Verificar a execução completa sem rede, incluindo fontes e ícones (124). Preparar launcher instalável e associação de arquivos para abrir por duplo clique.
- Antes de tornar o projeto público, decidir a licença com o responsável, revisar licenças de terceiros e preparar guias de instalação, arquitetura, desenvolvimento, contribuição, segurança, changelog e modelos para bugs e sugestões (127). A publicação pública requer decisão própria.

## Ajuste de formas no editor web

Atualizado o controle Cantos com o visual compacto da barra de miniaturas da biblioteca. Disponível para formas poligonais, inclusive setas e estrelas. O ajuste é proporcional e compartilhado pelo quadro, miniaturas e exportação. A etapa de blocos e documentos segue pendente de aprovação.

## Reorganização do editor web

Etapas A a D entregues. A seleção reúne propriedades, agrupamento e alinhamento. A barra principal concentra a criação, o menu Exportar e o histórico de edição. A câmera fica no canto inferior direito. A galeria organiza as formas por categoria, favoritos e recentes. O menu + recolhe ferramentas em larguras de até 900 px, com uma segunda redução a 640 px.

As preferências da galeria ficam no navegador. A verificação responsiva usa Chromium com larguras simuladas. A avaliação de gestos em aparelhos físicos permanece pendente. A v0.19.5 continua aguardando aprovação.

### Preferências e posição das cores

Animações ligadas por padrão em novos perfis, preservando as escolhas anteriores. As cores ficam no fim da edição, antes das ações de duplicar e excluir. A próxima etapa do plano continua pendente de aprovação.

### Ícones e ferramentas do lápis

Ícones agora tem acesso direto ao lado de Formas. Laser, Pincel aquarela e Spray compartilham a barra do lápis. Os pincéis guardam pontos e uma semente por traço para reproduzir a textura no quadro e na exportação. Traços excepcionalmente longos usam amostras mais espaçadas para limitar o custo de desenho. A próxima etapa continua aguardando aprovação.

### Elementos e estilos

Cartas e notas adesivas passaram de Formas para Elementos, com favoritos e recentes locais. A carta padrão, os 12 formatos e as medidas personalizadas ficam em Elementos → Carta. Copiar estilo e Colar estilo passaram do A⁺ para o menu de contexto de objetos, conexões e células. Atalhos e pincel de estilo continuam disponíveis. O próximo passo do plano geral ainda aguarda aprovação.

### Precisão e distribuição sem sobreposição

O painel e a barra flutuante mantêm pelo menos 16 px entre os limites dos blocos ao alinhar ou distribuir. A operação considera a rotação e preserva a posição relativa dos membros do mesmo grupo. Objetos fora da seleção não são reposicionados. A próxima etapa permanece pendente de aprovação.

### Giro no painel Precisão

Implementado o retorno a 0° por número ou botão, com prévia durante o arraste horizontal, encaixe de 15° com Shift e cancelamento com Esc. Cada arraste gera uma única etapa de desfazer. Traços antigos sem ângulo registrado usam a orientação salva como referência de 0°.

### Organização de grupos em Precisão e guias

Adicionados X e Y da seleção, linha, coluna e grade com distância e número de colunas ajustáveis. Os blocos seguem a ordem da seleção e usam o canto superior esquerdo como referência. A grade reserva espaço para o maior bloco de cada linha e coluna. Objetos bloqueados ou externos ficam fora do cálculo e podem ocupar a área de destino. A próxima etapa do plano segue pendente de aprovação.

### Contorno das formas

A barra flutuante separa estilo e espessura em menus independentes. As opções disponíveis e o formato salvo permanecem iguais. A próxima etapa do plano aguarda aprovação.

### Atalhos da barra inferior esquerda

Componentes e modelos voltou ao lado do nome da Tree e saiu de Elementos. A seta foi removida. Duplicar Tree passou para Arquivo no menu superior. A próxima etapa aguarda aprovação.

### Propriedades de várias Folhas

O painel aplica cada campo às Folhas selecionadas, indica valores diferentes e permite desfazer a edição em uma etapa. Folhas bloqueadas só participam do controle de bloqueio. Alterar o nome em conjunto atribui o mesmo nome às Folhas editáveis. A próxima etapa continua pendente de aprovação.

### Ajuda de Componentes e modelos

As instruções de criação e inserção ficam no botão **?** do cabeçalho e começam recolhidas a cada abertura. Avisos de operação continuam visíveis. A próxima etapa aguarda aprovação.

### Galerias simplificadas

Na etapa anterior, Formas usava uma grade única sem categorias. Formas e Elementos deixaram de exibir e registrar favoritos e recentes. As preferências anteriores permanecem no navegador sem uso. A próxima etapa aguarda aprovação.

### Ferramentas do Lápis

Aquarela e Spray foram removidos da criação de traços. A renderização dos desenhos anteriores foi mantida para leitura e exportação. A próxima etapa aguarda aprovação.

### Guias das cartas

Carta padrão e formatos fixos usam guias na prévia e na inserção. O encaixe do canto durante o redimensionamento se aplica a cartas sem rotação. A próxima etapa continua pendente de aprovação.

### Rolagem dos formatos

Formatos e Cartas usam a barra fina com trilho transparente do editor. A próxima etapa continua pendente de aprovação.

### Revisão visual A–G concluída

- A e C · Ícones, tokens de interface, caixas de seleção, interruptores e diálogos compartilhados. Consulte [DESIGN.md](DESIGN.md).
- B · Amostras das pontas do lápis, ferramentas das cartas e controles ilustrados de enquadramento.
- D · Precisão com dicas recolhíveis e guias visuais. Camadas reordenáveis com lista de membros por tipo e seleção individual.
- E · Grupos na tabela e abas de Dados, Aparência e Valores no gráfico com prévia persistente.
- F · Folhas mostram a orientação do formato. A galeria de Formas volta a usar categorias e recentes por solicitação do usuário. Elementos permanece separado.
- G · Destaque da Tree atual, ações contextuais e estados vazios na biblioteca.

Próxima etapa de produto sujeita à aprovação do usuário. Não iniciar o launcher nesta fase. Ao criar novos controles, conferir teclado, zoom e telas estreitas e preservar o formato dos documentos existentes.

Ajuste visual aprovado · Rótulos da barra de cores restaurados para 8 px e cor secundária, mantendo os ícones e controles.

### Auditoria de tabelas concluída

Correções de arredondamento, comparações, vazios, critérios, erros em intervalos e números em argumentos de SOMA. A edição preserva o histórico ao cancelar, protege o cabeçalho ao perder a última linha e respeita referências coladas em ordem visual. Regressões em tests/unit/gridmath.test.ts e tests/e2e/audit.spec.ts.

O ponto de milhar brasileiro vale para digitação nova. Não migrar valores existentes automaticamente. Como próxima revisão opcional, testar importações com separadores internacionais e oferecer escolha de localidade antes de converter. Aguardar aprovação para a próxima etapa.

### Escopo da ordenação e painel de dados

Entregue no editor web. A seleção de coluna ordena células visíveis e altera o conteúdo. A tabela inteira usa a projeção de linhas existente. Ctrl+A no quadro preserva a coluna de origem para ordenar. A combinação de ordem geral com ordenação isolada pode guardar posições em view.order.rank. Uma nova ordenação geral ou alteração estrutural de linhas libera essa ordem fixa.

O painel separa alcance, coluna, ordem, condição e prévia. A filtragem continua operando em linhas. Cenários de regressão em tests/e2e/sort-scope.spec.ts cobrem cancelar, reaplicar, desfazer, refazer, persistência, valores brasileiros, fórmulas e tela estreita. Próxima revisão opcional, mediante aprovação, é avaliar referências relativas ao mover células com fórmulas. Manter o planejamento das próximas versões.

### Indicadores de filtros e ordenação

Funis ativos verdes e selo de tabela com colunas, direção e contagem. A primeira implementação guardava apenas a última ordenação isolada em columnOrder. Trees anteriores continuam compatíveis, sem inferir ordenações isoladas antigas. Testes de persistência, limpeza e escopo em tests/e2e/sort-scope.spec.ts. A próxima etapa permanece sujeita a aprovação.

### Indicadores independentes por coluna

O quadro e o painel mantêm ordens isoladas simultâneas em columnOrders e leem columnOrder em Trees antigas. Limpar só uma coluna preserva os demais filtros e indicadores. Limpar visão atua na tabela inteira. Para reverter movimentos de células, use desfazer. Regressões em tests/e2e/sort-scope.spec.ts cobrem B e C, sentidos diferentes, persistência, desfazer, filtros combinados e limpeza. A próxima etapa continua sujeita a aprovação.

### Seleção vertical no funil

O funil e a letra usam selectVisibleColumn no quadro. Ao aplicar ou limpar o filtro, a seleção da coluna acompanha a visão atual. Sem linhas visíveis, o funil abre o painel de condições. O teste em sort-scope.spec.ts cobre a troca da tabela inteira pela coluna C, a filtragem, a limpeza e a ordenação isolada. Próxima etapa sob aprovação.

### Seleção da tabela em um clique

O canto entre os eixos ganhou um botão no quadro e no editor completo. No quadro, reutiliza a seleção de Ctrl+A, preservando filtros e a coluna de ordenação. A alça de movimento fica à esquerda. O editor completo seleciona a grade original. Testes em sort-scope.spec.ts cobrem os dois botões e a formatação sem alterar linhas filtradas. Aguardar aprovação antes da próxima etapa.

### Revisão dos filtros da planilha — concluída

- Filtros independentes por coluna, alcance persistente, limpeza individual e prévia. Filtros anteriores sem alcance preservam o comportamento de linha inteira.
- Comparações de datas, porcentagens, texto exibido e vazios. Menu agrupado e adaptado a telas baixas.
- Alturas estáveis e aviso sem resultados. A edição no quadro protege células ocultas. Ao alterar a projeção, verificar também seleção, preenchimento, exportação e referências originais.
- Regressões em `tests/e2e/filter-display.spec.ts` e `tests/e2e/sort-scope.spec.ts`. Próxima etapa depende de aprovação.

### Condições e ordenação em Dados da tabela

O painel separa a coluna de pesquisa, o alcance e a ordenação. Uma condição pode mudar de coluna sem deixar uma cópia. Há remoção individual, limpeza em lote e combinação E ou OU para linhas. A prévia centraliza o aviso vazio. A pesquisa global é armazenada com coluna -1, reservada para filtros. As condições anteriores continuam usando E por padrão.

O limite é uma condição por coluna e mais uma global. Os filtros de células continuam independentes da combinação de linhas. A próxima etapa aguarda aprovação.

### Revisão das condições de filtro

As 15 condições têm testes em linhas e células com dados mistos. A prévia realça os valores correspondentes do filtro de linha ativo. Novas buscas globais começam em células individuais e ignoram colunas ocultas. Filtros existentes preservam o alcance. Um número de série sem formato de data continua sendo número. Próxima etapa sujeita a aprovação.

### Filtros simplificados

O painel explica a diferença entre **Só as células** e **Linhas inteiras** junto aos controles. A ordenação começa recolhida. **Limpar Filtros** preserva a ordem no painel e no funil. **Limpar ordenação** remove a ordem visual. Para desfazer o movimento de células já aplicado, use Ctrl+Z.

### Segunda revisão das planilhas e dos cálculos

- AutoSoma do quadro exclui as células ocultas, agrupa intervalos e valida os limites antes de inserir a fórmula. A soma fixada no selo acompanha os filtros.
- Entradas brasileiras, lógica, tipos mistos e agregações receberam testes. A barra mostra resultados e dicas de erro. O editor permite alternar entre a grade original e as células visíveis.
- A ordenação de registros é visual. A ordenação isolada pelo cabeçalho ou por **Só coluna** move dados e ajusta referências relativas. Ctrl+Z desfaz esse movimento. A revisão também cobre o encaixe das barras em telas estreitas.
- Limitações atuais incluem um total fixado por tabela e edição individual na visão atual. Operações em bloco continuam na grade original. Próxima etapa sujeita a aprovação.

### Revisão geral do editor · etapas 1 a 7

As cópias em conjunto preservam referências internas de tabelas, indicadores e gráficos. A edição de referências aceita espaços em torno de !. Colar estilo conserva links por trecho. Os atalhos de zoom acessam o comando diretamente. As formas exibem negrito e itálico na barra compacta. Linhas livres participam da precisão e de grupos. A exportação desenha tarefas em várias linhas, com progresso e conclusão.

Dimensões nulas de linhas livres não são redimensionáveis por escala. As conexões entre nós mantêm o comportamento próprio. As melhorias preventivas da etapa 8 aguardam aprovação.

### Revisão de cópias, vínculos e importação

Corrigimos a colagem de decimais e de blocos com fórmulas, a movimentação de referências pelo menu Recortar e a substituição por CSV após edições estruturais. Linhas duplicadas isoladamente recuperam os controles. Modelos inseridos em outra Tree sem a tabela de origem deixam indicadores e gráficos desconectados. Para transportar os vínculos, inclua a tabela no modelo. Vínculos já gravados em Trees antigas exigem conferência manual. A etapa 8 segue aguardando aprovação.

### Revisão de histórico, tipos de célula e Folhas

Ao desfazer a criação de uma tabela, o editor reserva o identificador para evitar que um modelo antigo passe a ler uma tabela nova. Fórmulas e regras de modelos de outra Tree usam as tabelas incluídas na cópia. Referências ausentes viram `#REF!`. Vínculos antigos já gravados continuam exigindo conferência manual.

Colar valores preserva resultados de texto, números pequenos e valores lógicos. A exclusão libera o último membro de um grupo e a duplicação conjunta de Folhas preserva conexões entre elas. Para trajetos manuais, os pontos intermediários acompanham proporcionalmente o deslocamento das duas pontas. A etapa 8 permanece pendente de aprovação.

### Revisão da transferência de células e dos modelos

O teclado e o menu compartilham a captura dos intervalos, os tipos literais e o tratamento de referências. Recortar move o intervalo visível mantendo os endereços. Colar fórmulas sem alterações não cria uma etapa para desfazer. Modelos novos identificam as tabelas mesmo após renomeação e reutilização do nome. Em modelos anteriores, referências externas sem identificação exigem revisão. O navegador precisa manter o formato interno para transportar a origem e os tipos entre comandos. A etapa 8 segue aguardando aprovação.

### Recorte das fotos das cartas

O editor da foto permite recorte retangular sem proporção fixa por mouse, toque ou teclado. A seleção fica registrada por face em coordenadas relativas à foto original e acompanha a exportação da carta. A imagem completa continua no projeto para permitir novos ajustes. O recorte não remove dados da foto no arquivo JSON. A etapa 8 permanece pendente de aprovação.

### Cartas — ajuste de imagem

Lixeira no rodapé do ajuste, com desfazer e preservação da outra face. A remoção é imediata. Testes em `tests/e2e/creative.spec.ts`. Próxima etapa sob aprovação.

### Germinar — primeira versão local entregue

- Acesso em Elementos ou Alt+G. Texto livre, perguntas, revisão de categorias por palavras-chave e vínculo opcional a um nó existente.
- `germinate.js` cria nós e fios nativos com uma operação de histórico. Interface em `workspace-ui.js`, `index.html` e `design.css`. Testes em `tests/e2e/germinate.spec.ts`.
- Limites atuais de 40 fragmentos e 3.000 caracteres. A classificação é heurística. Próximos passos possíveis, sob aprovação, incluem categorias personalizadas e reordenar ideias entre ramos.

### Germinar — revisão e recuperação de rascunhos

- Entregues ramos personalizados, captura por linha, reorganização por menus, destaque de duplicatas e recuperação via sessionStorage por Tree. Os vínculos sugeridos precisam ser confirmados novamente ao reabrir.
- Entrada de até 8.000 caracteres e 80 fragmentos. Sem armazenamento da revisão no documento. Se o navegador bloquear o armazenamento, a recuperação se limita à memória da página.
- Testes em `tests/e2e/germinate.spec.ts`. Uma futura revisão pode explorar organização por arraste e dicionários personalizados, mediante aprovação.

### v1.0 · Launcher instalável — beta 1

O usuário autorizou o início do desktop. Implementados launcher compartilhado, perfil local isolado, editor empacotado, salvamento ao fechar, associação de .palmtree com importação como cópia JSON e empacotamento NSIS e DEB x64. Consulte [desktop/README.md](../desktop/README.md) para reproduzir e validar.

Próximos passos sujeitos a aprovação incluem validação em instalações limpas, assinatura, distribuição de atualizações verificadas e evolução do formato portátil. A publicação do código e a escolha da licença continuam pendentes.

### Distribuição desktop

O GitHub Actions gera o EXE, o DEB e os hashes SHA-256 a partir de tags de versão. A publicação da beta usa o fluxo manual sobre a tag original. Consulte [o guia de releases](../desktop/README.md#github-releases). Próximos passos sob aprovação incluem assinatura de código e validação da instalação Windows.

### Desktop · beta 2 — desempenho do launcher

- Adiada a montagem da última Tree até a seleção, com exceção da recuperação de edições pendentes. A biblioteca desenha os cartões quando exibida e libera as miniaturas ao fechar no modo launcher. Continuar a mesma revisão preserva o histórico e verifica a revisão persistida.
- Menos controles simultâneos no zoom panorâmico, grade pontilhada reutilizável com espaçamento inteiro e sem animação de entrada em massa a partir de 128 nós.
- Para comparar, rode `node tests/launcher-perf.mjs` com a prévia local na porta 3000 e Chromium instalado. São três recargas com 31 Trees, uma delas com 1.000 nós, em perfil descartável. O tempo total inclui abrir a primeira Tree. Conferir também `tests/viewport.mjs` e `desktop/smoke.cjs`.
- Limites atuais incluem a leitura dos dados e dos bancos de imagens de todos os projetos na entrada. Próximo passo sob aprovação é separar metadados e conteúdo pesado no armazenamento e medir em bibliotecas com muitos anexos.

### Desktop · beta 3 — atualização pelo launcher

Botão de consulta sob demanda, autenticação temporária de leitura para o repositório privado, comparação de versões, download com progresso e validação de tamanho e SHA-256. O processo principal solicita confirmação e salvamento antes de abrir o instalador do sistema. A beta 2 e anteriores ainda precisam do download manual da beta 3. Testar uma atualização Windows completa com uma versão posterior e avaliar assinatura de código mediante aprovação.
