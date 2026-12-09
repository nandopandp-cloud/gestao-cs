# Gestão de CS · Jovens Gênios

Plataforma de gestão de pessoas do time de Sucesso do Cliente. Mostra quantas colaboradoras são necessárias para cobrir a carteira, quanto cada uma está ocupada e quando o time precisa de reforço.

## O que a plataforma faz

| Tela | Para quê |
| --- | --- |
| **Painel** | Demanda × capacidade, quantas colaboradoras o time precisa (a 100% e na Zona Verde), utilização de cada pessoa, capacidade por cluster, alerta de sobrecarga e histórico de alterações. |
| **Distribuição** | Quadro para arrastar clientes entre colaboradoras. Antes de soltar, mostra como a colaboradora ficaria. Também distribui automaticamente os clientes sem responsável sem tirar ninguém da Zona Verde. |
| **Equipe** | Um card por colaboradora com zona, horas livres e quantos clientes de cada cluster ainda cabem. Permite cadastrar, editar jornada e remover colaboradoras. |
| **Carteira** | Lista de clientes com busca, filtros, realocação direto na tabela, horas personalizadas por cliente, subcarteiras e importação em lote. |
| **Simulador** | Simula novos contratos e contratações e mostra se o time aguenta, além de permitir montar o mix de clusters de uma carteira. Nada é salvo. |
| **Configurações** | Horas por cluster, jornada padrão, semanas por mês e limites das zonas. |

### Regras de cálculo

- **Capacidade semanal** de uma colaboradora: horas/dia × dias/semana (padrão 8 × 5 = 40h). Cada pessoa pode ter jornada própria.
- **Demanda de um cliente**: horas semanais do cluster (Piloto 12h, Bronze 8h, Prata 14h, Ouro 22h), a menos que o cliente tenha horas personalizadas.
- **Mensal**: semanal × semanas por mês (padrão 4, configurável).
- **Utilização**: horas alocadas ÷ capacidade.
- **Faixas de governança**:
  - Zona Verde (≤ 85%): absorve novos contratos e pilotos enviados pelo Diretor.
  - Zona Amarela (86% – 100%): redistribuição interna entre subcarteiras.
  - Zona Vermelha (> 100%): business case para reforço do time. Fica destacada em todas as telas.
- **Time ideal**: demanda total ÷ (capacidade padrão × 85%), arredondado para cima.

## Acesso e carteiras

O único login é pelo Google, e apenas os e-mails de [src/lib/allowlist.ts](src/lib/allowlist.ts) entram, cada um com um papel:

| E-mail | Papel | O que vê |
| --- | --- | --- |
| fernando.rodrigues@jovensgenios.com | Administrador | Todas as carteiras, a visão consolidada e as configurações gerais |
| amanda.glasser@jovensgenios.com | Gestora | Só a Carteira 1 |
| rayaneklem@jovensgenios.com | Gestora | Só a Carteira 2 |
| rosana.palmeira@jovensgenios.com | Gestora | Só a Carteira 3 |

Para dar acesso a uma nova gestora:

1. Inclua o e-mail dela como `"gestor"` em `src/lib/allowlist.ts` e faça o deploy.
2. Em **Configurações → Carteiras**, logado como admin, preencha o e-mail dela na carteira correspondente.

Cada colaboradora e cada cliente pertencem a uma carteira. A gestora vê e edita apenas a própria. Clusters, jornada e faixas de governança valem para todas as carteiras, e só o admin os altera. A permissão é conferida no login, no proxy, em todas as páginas e em cada ação que grava dados.

## Stack

Next.js 16 (App Router, Server Actions) · Auth.js v5 (Google) · Neon Postgres + Drizzle ORM · Tailwind CSS v4.

## Como rodar

### 1. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha:

| Variável | Valor |
| --- | --- |
| `DATABASE_URL` | String de conexão do Neon |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Credenciais OAuth do Google (passo 2) |

### 2. Credenciais do Google

1. No [Google Cloud Console](https://console.cloud.google.com/), crie ou escolha um projeto da conta jovensgenios.com.
2. Em **APIs e serviços → Tela de consentimento OAuth**, escolha o tipo **Interno**. Assim, só contas do Workspace da Jovens Gênios conseguem iniciar o login, o que reforça a allowlist.
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha **Aplicativo da Web** e cadastre:
   - **Origens JavaScript autorizadas**: `http://localhost:3000` e a URL de produção
   - **URIs de redirecionamento autorizados**:
     - `http://localhost:3000/api/auth/callback/google`
     - `https://SEU-DOMINIO/api/auth/callback/google`
4. Copie o Client ID e o Client Secret para `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET`.

### 3. Banco e servidor

```bash
npm install
npm run db:setup   # cria as tabelas e os clusters padrão (pode rodar mais de uma vez)
npm run dev        # http://localhost:3000
```

### Deploy (Vercel)

1. Importe o repositório na Vercel.
2. Cadastre as quatro variáveis do passo 1 em **Settings → Environment Variables**. O `vercel.json` já força o framework Next.js e a região São Paulo (`gru1`, a mesma do banco).
3. Adicione a URL de produção nas credenciais do Google (passo 2.3).
4. Quando o schema mudar, gere a migração com `npm run db:generate` e aplique com `npm run db:migrate`.

## Estrutura

```
src/
  auth.ts                 Auth.js + allowlist no login
  proxy.ts                redirecionamento de quem não está autenticado
  db/schema.ts            tabelas (settings, clusters, portfolios, collaborators, clients, activity_log)
  lib/capacity.ts         regras de capacidade, zonas e distribuição (código puro e testável)
  lib/data.ts             leitura do banco e cálculo dos indicadores
  app/actions.ts          Server Actions (todas validam a sessão e os dados)
  app/(app)/…             páginas autenticadas
  components/             UI (ui.tsx) e componentes interativos (client/)
drizzle/                  migrações SQL
scripts/                  seed dos parâmetros e clusters padrão
```
