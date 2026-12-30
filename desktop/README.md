# Palm Tree Desktop · 1.0.0-beta.1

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
