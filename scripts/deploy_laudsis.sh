#!/bin/bash

# ============================================
# 🚀 LAUDSIS - SCRIPT DE DEPLOY AUTOMÁTICO
# ============================================
# Instalação:
# 1. Envie para /root/scripts/deploy_laudsis.sh
# 2. Dê permissão: chmod +x /root/scripts/deploy_laudsis.sh
# 3. Crie alias: echo "alias deploy='/root/scripts/deploy_laudsis.sh'" >> ~/.bashrc && source ~/.bashrc
# ============================================

LAUDSIS_DIR="/srv/app"

echo ""
echo "============================================"
echo "   🚀 INICIANDO DEPLOY AUTOMÁTICO - LAUDSIS"
echo "============================================"
echo ""

# Verificar se está no diretório correto
if [ ! -d "$LAUDSIS_DIR" ]; then
    echo "❌ ERRO: Diretório $LAUDSIS_DIR não encontrado!"
    exit 1
fi

cd $LAUDSIS_DIR

# 1. Git Pull
echo ">>> 📥 [1/5] Atualizando código do repositório..."
git pull origin main
if [ $? -ne 0 ]; then
    echo "❌ ERRO: Falha no git pull. Verifique se há conflitos."
    exit 1
fi

# 2. Garantir diretórios necessários
echo ">>> 📁 [2/5] Verificando diretórios..."
mkdir -p $LAUDSIS_DIR/uploads

# 3. Pergunta se quer rebuildar
echo ""
echo "❓ Deseja rebuildar a imagem do Backend?"
echo "   (y) Sim - Use se alterou requirements.txt, Dockerfile ou instalou libs novas."
echo "   (n) Não - Apenas atualiza o código (mais rápido)."
read -p "Opção (y/n): " -n 1 -r
echo ""
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]
then
    echo ">>> 🔨 [3/6] Reconstruindo imagem do Backend..."
    cd $LAUDSIS_DIR/backend
    
    docker build -t laudsis-backend:latest .
    if [ $? -ne 0 ]; then
        echo "❌ ERRO: Falha no build. Abortando."
        exit 1
    fi
    cd $LAUDSIS_DIR
else
    echo ">>> ⏩ [3/6] Pulando rebuild (usando imagem existente)..."
fi

echo ">>> 🔄 [4/6] Atualizando Serviços no Swarm..."

echo "    - Reiniciando Backend..."
docker service update --force laudsis_backend

echo "    - Reiniciando Worker..."
docker service update --force laudsis_worker

echo "    - Verificando Nginx..."
docker service update --force laudsis_nginx

# Aguardar backend iniciar antes de rodar migrations
echo ">>> ⏳ Aguardando Backend iniciar (10s)..."
sleep 10

echo ">>> 🗄️  [5/6] Aplicando migrações do banco de dados..."
docker exec $(docker ps -qf "name=laudsis_backend" | head -n 1) alembic upgrade head

echo ">>> 🧹 [6/6] Limpando imagens antigas e cache..."
docker system prune -f

echo ""
echo "============================================"
echo "   ✅ DEPLOY CONCLUÍDO COM SUCESSO!"
echo "   🌐 Acesse: https://example.com"
echo "============================================"
echo ""

