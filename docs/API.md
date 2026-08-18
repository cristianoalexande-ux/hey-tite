# API

- `GET /health`
- `POST /api/memories`
- `GET /api/memories`
- `GET /api/memories/:id`
- `PATCH /api/memories/:id`
- `DELETE /api/memories/:id`
- `POST /api/search`
- `POST /api/chat`
- `POST /api/memories/voice`
- `POST /api/memories/photo`

No modo local, o usuário é isolado pelo identificador local da instância. No modo Supabase, todas as rotas usam o usuário autenticado e o banco usa RLS.
