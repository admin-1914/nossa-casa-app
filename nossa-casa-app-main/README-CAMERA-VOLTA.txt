AJUSTE DA CAMERA E NAVEGACAO - NOSSA CASA

O que foi ajustado:
- Registro explicito do plugin nativo @capacitor/camera no projeto Android.
- Permissao CAMERA no AndroidManifest.xml.
- O botao Tirar foto agora exige a plataforma nativa; no navegador mostra orientacao e nao abre o seletor de arquivos.
- O botao Enviar arquivo continua abrindo o seletor de imagens/PDF.
- As setas de voltar existentes em Relatorios, Configuracoes e Edicao foram preservadas. Nao foi removido o nome Nossa Casa.

IMPORTANTE: o ZIP contem @capacitor/camera no package.json, mas o package-lock.json recebido nao registrava esse pacote. Na pasta do projeto, execute primeiro:

npm install @capacitor/camera@9.0.0

Depois:

npm run build
npx cap sync android

Se a sincronizacao regenerar android/capacitor.settings.gradle e android/app/capacitor.build.gradle, confira se aparece o modulo capacitor-camera. O Capacitor deve adiciona-lo automaticamente quando o pacote estiver instalado.

Depois:
cd android
gradlew.bat assembleDebug

Nao publique o aplicativo. Teste o APK no aparelho e confirme que Tirar foto abre a camera nativa. A camera nao pode ser validada neste ambiente sem um dispositivo Android.
