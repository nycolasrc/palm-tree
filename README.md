# Palm Tree

Editor de mapas mentais baseado em `mindmap-fixed45 (contagotas).html`.

## Executar

Na pasta do projeto, rode `python -m http.server 8000 --bind 127.0.0.1` e abra http://127.0.0.1:8000 no Chrome ou Edge. Encerre o servidor com Ctrl+C. O navegador busca as fontes no Google Fonts quando há conexão.

Use **Salvar JSON** para baixar o mapa editável e **Carregar JSON** para retomá-lo. Guarde os mapas separadamente do código. A exportação em PNG gera uma imagem.

## Desenvolvimento

- `index.html` contém a interface e o ícone.
- `style.css` controla a aparência.
- `app.js` contém o editor, os eventos e a importação e exportação.
- `tracos.js` calcula os contornos dos traços à mão livre.

Antes de publicar mudanças, crie e conecte nós, teste o conta-gotas, salve e recarregue o JSON e confira a exportação em PNG.

## Futuro launcher

O ponto de entrada é `index.html`. Para uma versão desktop, empacote os quatro arquivos juntos, verifique o suporte a EyeDropper e aos diálogos de arquivo e avalie incluir as fontes localmente. Mantenha os mapas do usuário fora da pasta de instalação para preservá-los nas atualizações.
