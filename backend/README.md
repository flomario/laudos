# LAUDSIS API - Backend (FastAPI)

Sistema de Laudos Veterinários - API Backend

## Estrutura do Projeto

```
example.com/
├── 00-prompts/           # Documentação de referência
├── 01-laravel-reference/ # Código Laravel original
├── 02-implementacao/     # Planos e docs
├── backend/              # ← VOCÊ ESTÁ AQUI
│   ├── app/
│   │   ├── api/routes/   # Endpoints da API
│   │   ├── core/         # Config e Celery
│   │   ├── db/           # Conexão com banco
│   │   ├── models/       # SQLAlchemy Models
│   │   ├── schemas/      # Pydantic Schemas
│   │   ├── services/     # Lógica de negócio
│   │   ├── utils/        # Funções utilitárias
│   │   └── main.py       # Entry point FastAPI
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/             # React + Vite
├── docker/               # Configs Docker
│   └── nginx/
└── docker-compose.prod.yml
```

## Como Executar

### Desenvolvimento Local

```bash
# Criar ambiente virtual
python -m venv venv
source venv/bin/activate  # Linux/Mac
venv\Scripts\activate     # Windows

# Instalar dependências
pip install -r requirements.txt

# Rodar servidor
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Docker (Produção)

```bash
# Build da imagem
docker build -t laudsis-api:latest .

# Deploy via Portainer
# Use docker-compose.prod.yml
```

## Tecnologias

- **Python 3.13** - Linguagem
- **FastAPI** - Framework Web
- **SQLAlchemy** - ORM
- **Alembic** - Migrations
- **Celery** - Background Tasks
- **Redis** - Cache/Queue
- **PostgreSQL** - Database
