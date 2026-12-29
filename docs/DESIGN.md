# Interface do Palm Tree

O quadro ocupa o espaço principal. A barra fixa cria elementos e a barra contextual edita a seleção. Mantenha ações de uso frequente acessíveis em um clique e deixe detalhes em menus ou painéis recolhíveis.

## Componentes compartilhados

- Use `design.css` e os tokens básicos de `style.css`. A fonte da interface é Poppins local. Não aplique as regras da interface aos textos criados na Tree.
- Use `PalmUI.icon(chave)` para acrescentar um SVG local e `PalmUI.replace(botão, chave, descrição)` para botões de ícone. O catálogo fica em `design.js`. Não insira conteúdo do usuário em HTML. Para nomes, títulos e mensagens, use `textContent`.
- Em botões sem texto, informe o nome acessível e uma dica curta com o atalho, quando existir. Use um ícone por ação. Quando um desenho não for suficiente para distinguir ações, mantenha a legenda.
- Use `await PalmUI.confirm(mensagem)`, `await PalmUI.prompt(mensagem, valorInicial)` e `PalmUI.notice(mensagem)`. Cancelar uma entrada devolve null. Uma string vazia pode ser uma ação válida, como remover um link. Preserve o intervalo de texto antes de abrir um diálogo de edição.
- Use interruptores para preferências de ativação contínua e caixas para seleção. Exponha o estado pelo controle nativo, por aria-pressed ou aria-expanded conforme o caso.
- A visualização temporária não deve gravar histórico. Uma alteração confirmada deve ser reversível quando aplicável.

## Referências visuais

| Propriedade | Referência |
| --- | --- |
| Corpo, legenda, título | 13, 11–12 e 14–16 px |
| Ícone | 16 px, com alternativas de 14 e 18 px |
| Controle compacto e ação principal | 28 e 32 px |
| Raio de controle e painel | 6 e 12 px |
| Fundo, painel, borda | --bg, --panel, --border2 |
| Seleção | --ui-selected e --ui-ink |
| Foco e ferramenta ativa | --accent |
| Aviso, perigo, informação | --ui-warn, --ui-danger, --ui-info |

Na barra contextual, preserve as legendas compactas de Exibir, Fundo, Título, Borda e Barra em 8 px com a cor --text2.

Use o verde para ações e estados ativos. Mantenha a operação por teclado e o foco visível. Alertas destrutivos dão foco a Cancelar. Ofereça acesso por toque às ações que aparecem ao passar o mouse. As transições respeitam movimento reduzido e a preferência do editor.

## Verificação antes da entrega

1. Abra o editor em largura de telefone e de computador. Confira o foco, Esc, textos longos, recortes e sobreposições.
2. Verifique a prévia, o cancelamento, desfazer e a reabertura da Tree nas ferramentas alteradas.
3. Execute `npm run build`, `npm test` e os testes Playwright pertinentes. `tests/e2e/design.spec.ts` cobre formas recentes, camadas e cancelamento de limpeza.
4. Inclua ativos novos em `vite.config.ts`. Atualize as referências de cache dos arquivos alterados em `index.html`.
