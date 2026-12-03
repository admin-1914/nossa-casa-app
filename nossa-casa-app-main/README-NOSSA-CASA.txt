NOSSA CASA — ATUALIZAÇÃO MOBILE

Implementado nesta versão:
- Layout responsivo para Android, com barra inferior fixa: Construção, Relatórios e Configurações.
- Indicadores financeiros com setas para entradas e saídas.
- Retirada do quadro separado de alimentação; alimentação continua dentro das despesas.
- Cadastro de compras e receitas, formas de pagamento, situação, responsável e origem da receita.
- Edição e exclusão de registros.
- Anexar comprovantes em imagem/PDF; botão de câmera com captura traseira em dispositivos compatíveis.
- Relatório para impressão/Salvar como PDF.
- Configuração local do limite do cartão, fatura do mês, valor reservado e dia de vencimento.
- Barra de meta e aviso visual nos sete dias anteriores ao vencimento.
- Dados continuam salvos no armazenamento local do aparelho.

AINDA NÃO IMPLEMENTADO / NÃO CONFIGURADO:
- Login Google / Firebase Authentication.
- Sincronização com a planilha Google Sheets.
- Controle de acesso protegido no servidor para os quatro participantes.
Esses recursos exigem configuração do projeto Google/Firebase e implantação autorizada de um Apps Script. Não foram publicados serviços nem alterada a planilha.

OBSERVAÇÕES:
- O PDF é gerado pela janela de impressão do navegador/Android; selecione “Salvar como PDF”.
- Os comprovantes ficam no armazenamento local e há limite de 2 MB por arquivo para evitar exceder a capacidade do localStorage.
- A captura pela câmera depende da permissão de câmera concedida ao aplicativo.
- Não usar esta versão como base compartilhada entre os quatro celulares até implementar autenticação, backend e regras de autorização.


ATUALIZACAO MOBILE - CAMERA E NAVEGACAO
- A acao Tirar foto usa o plugin nativo @capacitor/camera e solicita a camera traseira diretamente.
- Enviar arquivo continua abrindo o seletor de arquivos/galeria.
- Relatorios, Configuracoes e edicao de lancamento possuem botao de voltar com seta.
- A camera mantém o limite atual de comprovante de 2 MB e o arquivo continua local no aparelho.

Apos extrair este projeto, na pasta raiz execute:
  npm install
  npm run build
  npx cap sync android

Depois, se a sincronizacao regenerar android/capacitor-cordova-android-plugins/build.gradle, confira a ultima chamada cdvPluginPostBuildExtras: caso volte a aparecer sem declaracao, reaplique a protecao que foi necessaria nesta instalacao antes de compilar.
