# LAUDSIS - Guia de Deploy Detalhado para Iniciantes

## 📋 O que você vai precisar

1. **Bitvise SSH Client** - para conectar no servidor
2. **FileZilla ou WinSCP** - para enviar arquivos (opcional, pode usar Bitvise)
3. Acesso ao seu **servidor VPS** que já tem Docker e Portainer

---

## 🗂️ PASSO 1: Preparar os arquivos no seu computador

### 1.1 Build do Frontend (no seu computador local)

Abra o **PowerShell/Terminal no seu Windows** e execute:

```powershell
# Navegar até a pasta do frontend
cd C:\path\to\app\frontend

# Parar o servidor de desenvolvimento se estiver rodando (Ctrl+C no terminal que está rodando)

# Instalar dependências (se não tiver feito)
npm install

# Fazer o build de produção
npm run build
```

**Isso vai criar uma pasta `dist` dentro de `frontend` com os arquivos otimizados.**

---

## 📤 PASSO 2: Enviar arquivos para o servidor

### 2.1 Usar o Bitvise para enviar

1. Abra o **Bitvise SSH Client**
2. Conecte no seu servidor
3. Clique em **"SFTP"** (abre uma janela de transferência de arquivos)

### 2.2 Criar a estrutura no servidor

No painel direito (servidor), navegue até `/srv/` e crie a pasta `laudsis`:

```
/srv/app/
```

### 2.3 Enviar as pastas

**Do seu computador (painel esquerdo)** para o **servidor (painel direito)**:

| Do seu PC | Para o servidor |
|-----------|-----------------|
| `C:\path\to\app\backend` | `/srv/app/backend` |
| `C:\path\to\app\frontend\dist` | `/srv/app/frontend/dist` |
| `C:\path\to\app\docker` | `/srv/app/docker` |
| `C:\path\to\app\docker-compose.prod.yml` | `/srv/app/docker-compose.prod.yml` |

**Estrutura final no servidor:**
```
/srv/app/
├── backend/           # Código Python
│   ├── app/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env          # Suas credenciais
├── frontend/
│   └── dist/         # Build do React
├── docker/
│   └── nginx/
│       └── default.conf
├── uploads/          # Será criada automaticamente
└── docker-compose.prod.yml
```

---

## ⚙️ PASSO 3: Configurar o arquivo .env

### 3.1 Editar o .env no servidor

No Bitvise, abra o terminal SSH e execute:

```bash
# Editar o arquivo .env
nano /srv/app/backend/.env
```

### 3.2 Verificar/ajustar estas linhas:

```env
# Conexão com o banco PostgreSQL (ajuste para seu servidor)
DATABASE_URL=postgresql://user:password@localhost:5432/laudos

# Conexão com o Redis
REDIS_URL=redis://redis_redis:6379/0
CELERY_BROKER_URL=redis://redis_redis:6379/1

# Chaves secretas (MUDE ESTAS para algo único!)
SECRET_KEY=sua-chave-secreta-aqui
JWT_SECRET_KEY=sua-chave-jwt-aqui

# Caminho dos uploads (manter assim para Docker)
STORAGE_LOCAL_PATH=/app/uploads
```

**Para salvar no nano:** `Ctrl+O`, `Enter`, `Ctrl+X`

---

## 🐳 PASSO 4: Criar a pasta uploads e construir a imagem Docker

No terminal SSH do Bitvise:

```bash
# Criar pasta de uploads
mkdir -p /srv/app/uploads
chmod 755 /srv/app/uploads

# Navegar até a pasta do backend
cd /srv/app/backend

# Construir a imagem Docker (pode demorar alguns minutos)
docker build -t laudsis-backend:latest .
```

**Aguarde terminar.** Você verá mensagens de download e instalação.

---

## 🚀 PASSO 5: Deploy da Stack no Docker Swarm

### 5.1 Fazer o deploy

No terminal SSH:

```bash
# Navegar até a pasta do projeto
cd /srv/app

# Fazer o deploy da stack
docker stack deploy -c docker-compose.prod.yml laudsis
```

### 5.2 Verificar se está funcionando

```bash
# Ver os serviços
docker stack services laudsis

# Deve aparecer algo assim:
# ID      NAME               MODE        REPLICAS   IMAGE
# xxx     laudsis_backend    replicated  2/2        laudsis-backend:latest
# xxx     laudsis_nginx      replicated  1/1        nginx:alpine
# xxx     laudsis_worker     replicated  1/1        laudsis-backend:latest
# xxx     laudsis_scheduler  replicated  1/1        laudsis-backend:latest
```

### 5.3 Ver logs se houver problemas

```bash
# Ver logs do backend
docker service logs laudsis_backend

# Ver logs do nginx
docker service logs laudsis_nginx
```

---

## 🌐 PASSO 6: Configurar o Traefik (se ainda não estiver)

Se o Traefik já está configurado no seu servidor, o site deve estar acessível em:

```
https://example.com
```

---

## ❓ Troubleshooting (Problemas Comuns)

### Erro: "connection refused" ou banco não conecta

```bash
# Verificar se a network app-net existe
docker network ls | grep app-net

# Se não existir, criar:
docker network create --driver overlay app-net
```

### Erro: "image not found"

```bash
# Reconstruir a imagem
cd /srv/app/backend
docker build -t laudsis-backend:latest .
```

### Erro: "permission denied" uploads

```bash
chmod -R 755 /srv/app/uploads
```

### Ver logs detalhados

```bash
docker service logs -f laudsis_backend
```

---

## 🔄 Como Atualizar o Sistema

### Atualizar Backend

```bash
# Enviar novos arquivos via SFTP
# Depois no SSH:
cd /srv/app/backend
docker build -t laudsis-backend:latest .
docker service update --force laudsis_backend
docker service update --force laudsis_worker
docker service update --force laudsis_scheduler
```

### Atualizar Frontend

```bash
# No seu PC: npm run build
# Enviar pasta dist via SFTP para /srv/app/frontend/dist
# O nginx pega automaticamente
```

---

## ✅ Checklist Final

- [ ] Backend enviado para `/srv/app/backend`
- [ ] Frontend (dist) enviado para `/srv/app/frontend/dist`
- [ ] Nginx config em `/srv/app/docker/nginx/default.conf`
- [ ] Arquivo .env configurado com credenciais corretas
- [ ] Imagem Docker construída (`docker build`)
- [ ] Stack deployada (`docker stack deploy`)
- [ ] Site acessível em https://example.com
