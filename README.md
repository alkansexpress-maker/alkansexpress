# ALKAN EXPRESS

Plataforma de pedidos de recolha e entrega com área de cliente e painel administrativo.

## Stack
- React + TypeScript + Vite
- Supabase (Auth, PostgreSQL, Storage e Row Level Security)
- Interface responsiva em português

## Estado do projeto
Estrutura inicial. A integração real com Supabase será ativada após configurar as credenciais do projeto e aplicar as migrações SQL de segurança.

## Desenvolvimento

```bash
npm install
npm run dev
```

Crie um ficheiro `.env.local` com:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Nunca coloque a chave `service_role` no frontend.
