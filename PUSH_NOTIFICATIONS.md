# OlimpicosBoard Mobile v1.7.0 — Push Notifications

## O que foi integrado
- Solicitação de permissão de notificações no Android/iOS após autenticação.
- Criação do canal Android `default`.
- Geração do Expo Push Token em dispositivo físico.
- Registro autenticado em `POST /api/notifications/push-token`.
- Desregistro do token ao sair da conta (`DELETE /api/notifications/push-token`).
- Exibição de notificações recebidas em primeiro plano.
- Ao tocar em push com `data.matchId`, abre `/match-result/:id`; notificações sem partida abrem o início.

## Antes de compilar
1. Instale dependências com `npm install` (isso atualiza o package-lock com os pacotes nativos).
2. Vincule o projeto ao EAS: `npx eas-cli@latest init`.
3. Copie o `projectId` exibido e adicione em `app.json`:
   ```json
   "extra": {
     "eas": {
       "projectId": "SEU_PROJECT_ID"
     }
   }
   ```
4. Gere um development build ou APK com EAS. Push remoto não deve ser validado apenas no Expo Go ou no navegador.

## Comandos
```bash
npm install
npm run typecheck
npx eas-cli@latest build --profile preview --platform android
```

Se ainda não existir perfil `preview` no `eas.json`, configure-o ou use o perfil de build Android já existente no projeto.

## Backend necessário
A API deve estar na versão que contém:
- `POST /api/notifications/push-token`
- `DELETE /api/notifications/push-token`

O `EXPO_ACCESS_TOKEN` permanece exclusivamente no ambiente do backend (Render), nunca no app.

## Limitações desta etapa
- Web Push não foi implementado.
- A abertura de partida está ligada ao `matchId`; navegação específica para conquistas e convites será conectada quando esses eventos passarem a enviar seus respectivos identificadores/rotas.
- O fluxo precisa ser validado em aparelho Android físico com build EAS e API publicada.
