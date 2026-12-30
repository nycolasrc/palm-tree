# Palm Tree Desktop · 1.0.0-beta.2

## Instalar

- **Windows 10/11 x64** — execute `PalmTree-Setup-x64.exe`. Instala por usuário, com atalhos no menu Iniciar e na área de trabalho. Remova em Aplicativos instalados. O instalador ainda não tem assinatura digital. Confirme a origem e o SHA-256 antes de executar.
- **Debian/Ubuntu x64** — na pasta do pacote, execute `sudo apt install ./PalmTree-amd64.deb`. Abra Palm Tree no menu de aplicativos. Remova com `sudo apt remove palm-tree`. A instalação pode precisar de rede para dependências do sistema.

## Usar

O launcher lista até quatro Trees, com a atual em primeiro lugar. Use **Biblioteca → Início** para voltar. A biblioteca fica no perfil local do Electron (IndexedDB na origem palm://app). Mantenha a origem, o nome do produto e a pasta de dados estáveis em novas versões.

Para migrar da web, baixe um backup na biblioteca do navegador. No launcher, clique em **Restaurar backup** e confirme a importação como cópias. Para uma única Tree, use **Importar Tree**. A biblioteca é independente do navegador e não é sincronizada. Guarde um backup antes de atualizar ou desinstalar.

**Exportar Tree atual** cria uma cópia JSON com a extensão .palmtree. A versão beta ainda usa o mesmo esquema do editor web. Abrir pelo sistema operacional importa uma nova cópia, sem sobrescrever o original. O limite de abertura pelo launcher é 128 MB. O sistema pode pedir que você escolha o aplicativo padrão.

A execução é local. Fontes externas opcionais dependem das alternativas instaladas. Links HTTP(S) abrem no navegador externo mediante confirmação. Atualizações são manuais. Feche o aplicativo antes de instalar outra versão.

## Reproduzir os pacotes

Em Debian x64 com Node 22.12+, npm, Python 3, Pillow, curl, unzip, nsis e dpkg-dev, a partir da raiz do projeto:

```sh
npm ci
npm run build
python3 desktop/build.py linux /tmp/palm-cache dist-packages
python3 desktop/build.py win32 /tmp/palm-cache dist-packages
```

O script valida o SHA-256 dos binários oficiais do Electron 45.8.3 e conserva suas licenças. Gere os pacotes a partir de uma cópia limpa. Para atualizar o Electron, confira os dois hashes na publicação oficial e repita os testes.

```sh
npx playwright test launcher.spec.ts
dpkg-deb -x dist-packages/PalmTree-amd64.deb /tmp/palm-check
node desktop/smoke.cjs /tmp/palm-check/opt/palm-tree/palm-tree
```

O teste Electron precisa de uma sessão gráfica Linux e usa um perfil temporário. A automação Playwright não valida o sandbox do sistema instalado. Antes da versão estável, testar em máquinas limpas a instalação, os atalhos, o duplo clique, a atualização e a desinstalação com preservação da biblioteca. Validar assinatura e distribuição separadamente.

## GitHub Releases

O fluxo `.github/workflows/desktop.yml` empacota o commit da tag, executa os testes unitários e publica os instaladores com o arquivo de integridade. Uma tag com sufixo como `-beta.2` gera uma pré-release. A automação não atualiza as instalações existentes.

1. Após aprovação, atualize a versão em `desktop/package.json` e revise o texto da interface e as notas de lançamento. O empacotamento deriva as versões do NSIS e do DEB desse arquivo.
2. Publique o commit e envie uma tag correspondente à versão com prefixo `v`. O fluxo também aceita execução manual em Actions → Publicar Palm Tree Desktop com o nome de uma tag existente.
3. Confira os três anexos em Releases. Compare os arquivos com o SHA-256 da mesma release, pois compilações locais podem ter hashes diferentes. Uma release existente não é substituída automaticamente.
