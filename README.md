# Gestão Solidária

Sistema web de gestão de atendimentos para ONGs, desenvolvido como **Projeto de Extensão Acadêmica (PEX IV)** do curso de Análise e Desenvolvimento de Sistemas da Descomplica. Ajuda organizações sociais a cadastrar as pessoas assistidas, registrar os atendimentos e acompanhar indicadores em um só lugar.

## Visão Geral da Solução

O Gestão Solidária é uma solução **SaaS (Software as a Service) para ONGs**, entregue como aplicação web acessível por navegador, sem instalação local. A arquitetura é multi-tenant: uma única instância atende várias organizações, e cada uma tem seus dados isolados por identificador de organização (`organization_id`) e por políticas de segurança por linha (RLS) no PostgreSQL.

- **Flexibilidade:** cada organização configura a própria identidade nos relatórios, os tipos de apoio oferecidos e a composição da equipe, com perfis de acesso (administrador, operador e visualizador) que ajustam as permissões ao tamanho e à estrutura da instituição. O cadastro e a importação em massa permitem aproveitar bases já existentes em planilhas.
- **Escalabilidade:** o isolamento lógico por organização permite incluir novas instituições (onboarding autônomo) sem implantar uma nova instalação para cada uma. A aplicação é publicada em infraestrutura gerenciada (Vercel, em modelo serverless) e usa banco de dados PostgreSQL gerenciado (Supabase), o que dispensa a administração de servidores próprios.

**Aplicação em produção:** [gestao-solidaria-fmdi.vercel.app](https://gestao-solidaria-fmdi.vercel.app)

---

## Funcionalidades Principais

- **Assistidos:** cadastro individual e em massa.
- **Atendimentos:** registro de cada apoio concedido, com tipo de apoio, detalhes e valor opcional, além de histórico.
- **Dashboard:** totais de assistidos e atendimentos, valores por tipo de apoio, apoio mais demandado e gráfico de rosca.
- **Exportação para Excel (`.xlsx`):** planilhas com a identidade da instituição e backup completo dos dados.
- **Lixeira persistente:** registros excluídos podem ser recuperados.
- **Multi-ONG:** cada instituição se cadastra (onboarding) e vê somente os próprios dados, isolados por regras de segurança por linha (RLS) no banco.
- **Equipe e perfis de acesso:** administrador (acesso total), operador (cadastra, edita e importa) e visualizador (somente consulta).
- **Autenticação:** login, cadastro e recuperação de senha por e-mail.
- **Interface:** tema claro e escuro.

---

## Tecnologias Utilizadas

- **Front-end e Full-Stack:** [Next.js 16](https://nextjs.org/) (App Router, Server Actions), [React 19](https://react.dev/) e [TypeScript 5](https://www.typescriptlang.org/)
- **Estilização e Componentes:** [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), Base UI, Lucide Icons e Sonner
- **Banco de Dados e Autenticação:** [Supabase](https://supabase.com/) (`@supabase/supabase-js` e `@supabase/ssr`) com PostgreSQL e RLS
- **Planilhas:** SheetJS (`xlsx`)
- **Publicação:** [Vercel](https://vercel.com/)

---

## Estrutura do Projeto

```text
app/         # Rotas (App Router): assistidos, atendimentos, histórico, lixeira, configurações, login e onboarding
components/  # Componentes de interface, diálogos e formulários
services/    # Acesso aos dados: assistidos, atendimentos, equipe, onboarding, configurações e lixeira
utils/       # Utilitários (Supabase, permissões, Excel, moeda e ordenação)
supabase/    # Migrações SQL
```

---

## Como Executar Localmente

### 1. Pré-requisitos
- Node.js 20+ instalado
- Um projeto criado no [Supabase](https://supabase.com/)

### 2. Banco de Dados
No painel do Supabase, abra o **SQL Editor** e execute, nesta ordem, os arquivos da pasta [`supabase/migrations`](supabase/migrations):

1. [`20261101000000_base_schema.sql`](supabase/migrations/20261101000000_base_schema.sql): esquema base (tabelas `organizations`, `organization_members`, `beneficiaries`, `attendances` e `support_types`, índices, funções auxiliares, funções RPC `create_organization_with_admin` e `link_current_user_membership`, e políticas RLS por instituição e por papel). Contém apenas estrutura, sem dados, chaves ou segredos.
2. [`20261117000100_organization_settings.sql`](supabase/migrations/20261117000100_organization_settings.sql): configurações da organização.
3. [`20261120000100_persistent_trash.sql`](supabase/migrations/20261120000100_persistent_trash.sql): lixeira persistente.

Os scripts podem ser executados mais de uma vez com segurança. As tabelas de usuários ficam no esquema `auth` do próprio Supabase Auth, que já vem configurado em qualquer projeto novo.

### 2.1 Nota técnica: confirmação de e-mail do Supabase Auth
No ambiente de demonstração, a opção **Confirm email** (*Authentication → Sign In / Providers → Email*) foi mantida desativada de propósito. Com ela ativada, o Supabase passa a aplicar limites de envio de e-mail (por exemplo, nas redefinições de senha), o que torna o fluxo lento e restritivo para quem vai testar ou utilizar o sistema. A decisão evita bloquear usuários e avaliadores. Em um ambiente de produção, com servidor SMTP próprio, a confirmação pode ser reativada sem alterações no código.

### 3. Variáveis de Ambiente
Na raiz do projeto, crie um arquivo `.env.local` com:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-PUBLICA
```

> Nunca exponha a chave privada `service_role` na aplicação.

### 4. Instalar Dependências e Iniciar

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` no navegador.

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build otimizado de produção |
| `npm run start` | Inicia o servidor de produção após o build |
| `npm run lint` | Executa a verificação estática com ESLint |

---

## Licença e Finalidade

Projeto desenvolvido para fins acadêmicos e de extensão universitária (**PEX IV**), voltado ao apoio à gestão de atendimentos em organizações sociais.
