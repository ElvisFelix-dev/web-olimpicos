# OlimpicosBoard Frontend

Primeira versão da aplicação frontend do OlimpicosBoard, construída com Expo, React Native, TypeScript e Expo Router. O projeto está preparado para desenvolvimento inicial na Web e evolução para Android.

## Stack

- Expo SDK 54
- React Native + TypeScript
- Expo Router
- Roboto (Regular, Medium, Bold e Black)
- Ionicons via `@expo/vector-icons`
- React Native Reanimated
- React Native Gesture Handler
- Safe Area Context

## Requisitos

- Node.js LTS
- npm

## Instalação

```bash
npm install
```

## Executar na Web

```bash
npm run web
```

## Executar no Android

```bash
npm run android
```

Também é possível iniciar o Metro com `npm start` e abrir o projeto pelo Expo Go ou por um development build compatível.

## Verificar TypeScript

```bash
npm run typecheck
```

## Configurar a API

Copie `.env.example` para `.env` e configure `EXPO_PUBLIC_API_URL`.

Exemplo local:

```env
EXPO_PUBLIC_API_URL=http://localhost:3333/api
```

Em um celular físico, `localhost` aponta para o próprio aparelho. Nesse caso, use o IP local do computador que está executando a API.

## Estrutura

```text
app/
  (tabs)/
    _layout.tsx
    index.tsx
    games.tsx
    matches.tsx
    ranking.tsx
    profile.tsx
  _layout.tsx
  result-demo.tsx
src/
  animations/
  components/
  constants/
  theme/
assets/
```

## O que já existe nesta primeira versão

- Navegação inferior com Início, Jogos, Partidas, Ranking e Perfil.
- Dashboard inicial com cartões de estatísticas e partidas demonstrativas.
- Tipografia Roboto carregada pelo Expo Font.
- Tema escuro com navy, azul e dourado.
- Ícones Ionicons; a interface não utiliza emojis.
- Microinterações de botões e entradas animadas com Reanimated.
- Tela demonstrativa de resultado com alternância entre vitória e derrota.
- Estrutura inicial preparada para integração com a API.

## Observações

- Os números e partidas exibidos no Dashboard são dados fictícios para prototipação.
- A autenticação e as chamadas à API ainda não foram conectadas.
- A tela de resultado é uma prévia visual; não grava resultados.
- Esta entrega é o código-fonte inicial. Após instalar as dependências, execute `npm run typecheck` e valide a execução em Web antes de avançarmos.

## Autenticação (v0.2.0)

- Login por e-mail e senha (`POST /api/auth/login`).
- Cadastro por convite (`POST /api/auth/register`).
- Primeiro usuário da base pode ser criado como administrador, conforme regra da API.
- Refresh token na inicialização para restaurar a sessão.
- Logout com revogação do refresh token.
- Tokens armazenados em SecureStore no Android e localStorage na Web.
- Rotas privadas protegidas; perfil exibe dados reais do usuário.
- Link de convite: `/join?token=...`.

### Dependência adicional

Após extrair a atualização, execute `npx expo install expo-secure-store` para alinhar a dependência e o lockfile ao Expo SDK instalado.

### Configuração da API

Crie/atualize `.env` com `EXPO_PUBLIC_API_URL`.

- Navegador no mesmo computador da API: `http://localhost:3333/api`
- Android físico: use o IP LAN do computador, por exemplo `http://192.168.0.10:3333/api`.
- Android Emulator: normalmente `http://10.0.2.2:3333/api`.

A API precisa permitir a origem Web do Expo no `CORS_ORIGIN`.


## v0.9.0 — Roleta e Dados

- Roleta personalizada com inclusão e remoção de opções.
- Animação de giro e exibição do resultado sorteado.
- Dados virtuais D4, D6, D8, D10, D12 e D20.
- Seleção de múltiplos tipos de dados e quantidade de cada tipo.
- Soma automática dos resultados e histórico dos últimos lançamentos.
- Ferramentas executadas localmente, sem necessidade de novas rotas na API.


## v0.9.1 — Refinamento visual da roleta

- Roleta redesenhada com fatias circulares reais em SVG.
- Fatias e rótulos acompanham dinamicamente a quantidade de opções.
- Ponteiro e acabamento central dourado.
- Adicionada dependência `react-native-svg` compatível com Expo SDK 54 (`~15.12.1`).


## v1.0.0 — Nova identidade visual

- Nova identidade navy, vermelho e dourado.
- Ícone do aplicativo com brasão, coroa e peça de tabuleiro.
- Splash screen nativa com a nova marca.
- Tela de login redesenhada, mantendo a autenticação existente.
- Tela de cadastro alinhada à nova identidade.
- Tela inicial de carregamento com marca e mensagem.
- Botões e destaques globais atualizados para o novo vermelho da marca.

### Observação
A autenticação permanece a mesma. Não foi adicionado login social ou recuperação de senha porque esses fluxos ainda não existem no backend.


## v1.0.1 — Correção de assets

- Corrigidos os caminhos de importação do ícone nas telas inicial, login e cadastro. Os assets ficam na pasta `assets/` na raiz do projeto e são referenciados por caminho relativo a partir de `app/`.


## v1.1.0 — Dashboard 2.0

- Cabeçalho com saudação, apelido e avatar.
- Card de desempenho com posição no ranking e chamada para organizar partida.
- Estatísticas em cards individuais.
- Atalhos redesenhados para Sorteador e Roleta e Dados.
- Partidas recentes e conquistas com nova hierarquia visual.
- Mantidos os mesmos serviços e endpoints de carregamento do Dashboard.


## v1.2.0 — Perfil premium

- Perfil de jogador redesenhado com avatar, nome, apelido, biografia e papel no grupo.
- Estatísticas pessoais: partidas, vitórias, pódios, aproveitamento, pontos e coleção.
- Exibição das conquistas desbloqueadas.
- Nova tela de edição de perfil.
- Atualização persistente de nome, apelido e biografia via `PATCH /users/me`.
- Upload de avatar via `POST /users/me/avatar` usando o campo multipart `image`.
- Integração com o endpoint existente de avatar e Cloudinary no backend.
- E-mail permanece somente leitura nesta versão.
- Adicionada dependência `expo-image-picker` para selecionar fotos no dispositivo ou navegador.

### Instalação da dependência
Execute `npx expo install expo-image-picker` para garantir a versão compatível com seu SDK Expo.


## v1.3.0 — Ranking Premium

- Ranking global integrado ao endpoint `GET /rankings/global`.
- Ranking individual por jogo integrado ao endpoint `GET /rankings/games/:gameId`.
- Filtros entre classificação global e jogos cadastrados.
- Pódio visual para os três primeiros colocados.
- Lista completa com pontos, partidas, vitórias e aproveitamento.
- Destaque visual para o jogador autenticado.
- Avatar de jogador e identificação de convidados.
- Estados de carregamento, erro, lista vazia e atualização manual.
- Renovação de sessão em respostas HTTP 401.


## v1.4.0 — Catálogo administrativo

- Ações de administração visíveis apenas para administradores.
- Cadastro e edição de jogos com nome, descrição, categoria, editora, jogadores e duração.
- Upload/substituição da capa pelo Cloudinary.
- Importação CSV em duas etapas: pré-visualização e confirmação.
- Resumo de linhas válidas, duplicadas e com erros antes de importar.
- Remoção lógica protegida pelo backend para jogos sem partidas vinculadas.
- Adicionada a dependência `expo-document-picker` para selecionar arquivos CSV.

### Instalação
Execute `npx expo install expo-document-picker` para instalar a versão compatível com seu SDK Expo.


## Push Notifications (v1.7.0)
Consulte `PUSH_NOTIFICATIONS.md` para vincular o projeto ao EAS, configurar o `projectId` e gerar um build Android para validar push real.
