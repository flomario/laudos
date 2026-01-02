#!/bin/bash
# =============================================================================
# LAUDSIS - Deploy Script for Portainer/Swarm
# Run this script on the server to deploy the stack
# =============================================================================

set -e

echo "=========================================="
echo "LAUDSIS - Deploy Script"
echo "=========================================="

# Configuration
DEPLOY_PATH="/srv/app"
REPO_URL="https://github.com/seu-usuario/laudsis.git"  # Change this
BRANCH="main"

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Create directories
echo -e "${YELLOW}Creating directories...${NC}"
mkdir -p ${DEPLOY_PATH}/{backend,frontend,docker/nginx,uploads}

# Clone/Update repository (if using git)
# cd ${DEPLOY_PATH}
# git pull origin ${BRANCH}

# Build backend image
echo -e "${YELLOW}Building backend image...${NC}"
cd ${DEPLOY_PATH}/backend
docker build -t laudsis-backend:latest .

# Build frontend
echo -e "${YELLOW}Building frontend...${NC}"
cd ${DEPLOY_PATH}/frontend
npm ci
npm run build

# Copy nginx config if not exists
if [ ! -f "${DEPLOY_PATH}/docker/nginx/default.conf" ]; then
    echo -e "${YELLOW}Copying nginx config...${NC}"
    cp ${DEPLOY_PATH}/docker/nginx/default.conf ${DEPLOY_PATH}/docker/nginx/default.conf
fi

# Deploy stack
echo -e "${YELLOW}Deploying stack...${NC}"
cd ${DEPLOY_PATH}
docker stack deploy -c docker-compose.prod.yml laudsis

# Wait for services
echo -e "${YELLOW}Waiting for services to start...${NC}"
sleep 10

# Check services
echo -e "${GREEN}Stack deployed! Checking services:${NC}"
docker stack services laudsis

echo ""
echo -e "${GREEN}=========================================="
echo "Deploy complete!"
echo "Access: https://example.com"
echo "=========================================="
