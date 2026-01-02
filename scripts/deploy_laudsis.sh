#!/bin/bash

# ============================================
# 🚀 LAUDSIS - SCRIPT DE DEPLOY AUTOMÁTICO
# ============================================
# Instalação:
# 1. Envie para /root/scripts/deploy_laudsis.sh
# 2. Dê permissão: chmod +x /root/scripts/deploy_laudsis.sh
# 3. Crie alias (opcional): alias deploy='/root/scripts/deploy_laudsis.sh'
# ============================================

echo ""
echo "============================================"
echo "   🚀 INICIANDO DEPLOY AUTOMÁTICO - LAUDSIS"
echo "============================================"
echo ""

# Pergunta se quer rebuildar (útil quando muda Dockerfile/requirements)
echo "❓ Deseja rebuildar a imagem do Backend?"
echo "   (y) Sim - Use se alterou requirements.txt, Dockerfile ou instalou libs novas."
echo "   (n) Não - Apenas atualiza o código (mais rápido)."
read -p "Opção (y/n): " -n 1 -r
echo ""
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]
then
    echo ">>> 🔨 [1/4] Reconstruindo imagem do Backend..."
    cd /srv/app/backend
    
    # Build sem cache para garantir
    docker build -t laudsis-backend:latest .
    if [ $? -ne 0 ]; then
        echo "❌ ERRO: Falha no build. Abortando."
        exit 1
    fi
    cd ..
else
    echo ">>> ⏩ [1/4] Pulando rebuild (usando imagem existente)..."
fi

echo ">>> 🔄 [2/4] Atualizando Serviços no Swarm..."

# Atualiza Backend e Worker (forçando restart para pegar código novo)
echo "    - Reiniciando Backend..."
docker service update --force laudsis_backend

echo "    - Reiniciando Worker..."
docker service update --force laudsis_worker

# Atualiza Nginx (caso tenha mudado config)
echo "    - Verificando Nginx..."
docker service update --force laudsis_nginx

echo ">>> 🧹 [3/4] Limpando imagens antigas e cache..."
docker system prune -f

echo ""
echo "============================================"
echo "   ✅ DEPLOY CONCLUÍDO COM SUCESSO!"
echo "   🌐 Acesse: https://example.com"
echo "============================================"
echo ""
