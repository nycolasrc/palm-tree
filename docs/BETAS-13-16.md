# Palm Tree Desktop · Betas 13 a 16

## Beta 13 · auditoria

Execute `node desktop/benchmark.cjs /caminho/para/palm-tree` com tela disponível. Para Chromium, inicie o servidor local na porta 3000 e omita o caminho do executável. BENCH_URL e CHROMIUM_PATH permitem alterar os padrões. O teste usa perfis temporários. Cada tamanho teve uma execução, sem média estatística.

| Nós | Chromium anterior → otimizado (ms) | Electron abertura (ms) | FPS | Heap JS (MiB) | Gravação IndexedDB / total com SQLite (ms) |
|---:|---:|---:|---:|---:|---:|
|100|64 → 91|30|58,8|5|5 / 10|
|500|138 → 97|105|52,2|6|12 / 21|
|1.000|217 → 126|163|51,8|5|10 / 19|
|5.000|984 → 834|617|59,1|8|23 / 42|
|10.000|2.180 → 1.827|1.412|59,7|12|57 / 77|

Teste sintético no Linux com cartões de texto em 100 colunas. Abertura mede loadState até dois quadros, com dados já em memória. FPS cobre 40 deslocamentos de 50 px. Memória é apenas o heap JS informado pelo Chromium, sujeito a coleta de lixo. Não inclui GPU, DOM nativo ou outros processos. Salvamento após editar um texto. A coluna Chromium compara o código anterior com a primeira otimização. Os valores Electron são da versão integrada em outra configuração de janela. Nenhuma dessas medições prevê o desempenho em hardware específico, com muitas imagens ou tabelas.

A virtualização e o índice espacial já existiam. app.js reutiliza a marcação de nós simples com estilo igual, preservando o texto para medição. performance.js adia os eventos de edição até o primeiro uso. Há custo inicial de layout e criação de elementos mesmo fora da câmera.

## Beta 14 · gravação incremental

O IndexedDB existente continua recebendo o salvamento normal. native-library.js reconcilia identificadores e revisões ao abrir a biblioteca desktop. A primeira cópia pode consumir tempo e espaço adicionais. O worker desktop/vault.cjs armazena em Trees/library.sqlite apenas blocos novos, comprimidos e identificados por SHA-256. O manifesto referencia blocos, imagens e histórico. A serialização do documento e o envio de dados ao worker ainda podem envolver a Tree inteira. As duas bases têm transações separadas. Se o processo parar entre elas, a próxima inicialização reconcilia as revisões.

## Beta 15 · recuperação

Em Arquivos → Backups locais, a origem Versões recentes oferece até oito estados de conteúdo por Tree. Alterar apenas a câmera não consome outra versão. A primeira sincronização com Trees do dia UTC gera uma cópia independente. Os três dias mais recentes com backup são mantidos. A exclusão definitiva remove as revisões da base ativa, mas cópias diárias anteriores podem persistir até a rotação.

A restauração verifica os blocos e valida as Trees antes de importá-las como cópias. Para preservar portais entre projetos, restaure a biblioteca inteira. Se uma revisão estiver corrompida, tente uma origem diária. O diálogo requer uma biblioteca operacional. O perfil e o disco são compartilhados, portanto mantenha também um backup JSON externo. Alterações posteriores ao último salvamento confirmado podem se perder em uma falha.

## Beta 16 · imagens

Imagens e fotos de cartas fora da câmera liberam a referência de exibição. O navegador controla a liberação efetiva da memória decodificada. A importação de JSON valida fontes distintas em pares. O exportador volta a solicitar as imagens e solta as distantes ao terminar. Exportações grandes ainda podem atingir picos de memória. O conteúdo original e o formato de intercâmbio são preservados.
