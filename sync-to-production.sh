#!/bin/bash

###############################################################################
# Sync Development to Production
# 
# Sync code từ /root/project-dev về /root/project (production)
# Tự động backup production trước khi sync
# 
# Usage: ./sync-to-production.sh
###############################################################################

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PROJECT_ROOT="/root/project"
DEV_FOLDER="/root/project-dev"
BACKUP_FOLDER="/root/project-backup-$(date +%Y%m%d-%H%M%S)"

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[⚠]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

# Check if dev folder exists
if [ ! -d "$DEV_FOLDER" ]; then
    print_error "Development folder not found: $DEV_FOLDER"
    print_status "Run ./setup-dev-folder.sh first to create development folder"
    exit 1
fi

# Confirm action
echo "=========================================="
print_warning "Sync Development to Production"
echo "=========================================="
echo ""
echo "This will:"
echo "  1. Backup production to: $BACKUP_FOLDER"
echo "  2. Sync code from: $DEV_FOLDER"
echo "  3. To: $PROJECT_ROOT"
echo ""
print_warning "⚠️  Production will be updated!"
echo ""
read -p "Continue? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    print_error "Aborted"
    exit 1
fi

# Check if production PM2 is running
if pm2 list | grep -q "api.*online\|client.*online"; then
    print_warning "Production PM2 processes are running"
    read -p "Stop PM2 processes before sync? (Y/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Nn]$ ]]; then
        print_status "Stopping PM2 processes..."
        pm2 stop all
        PM2_STOPPED=true
    else
        PM2_STOPPED=false
    fi
else
    PM2_STOPPED=false
fi

# Backup production
print_status "Creating backup of production..."
mkdir -p "$BACKUP_FOLDER"

# Backup important files
rsync -av \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude 'logs' \
    --exclude '.git' \
    "$PROJECT_ROOT/" "$BACKUP_FOLDER/"

print_success "Backup created: $BACKUP_FOLDER"

# Sync from dev to production
print_status "Syncing code from development to production..."
print_warning "This will overwrite production files!"

# Files to sync (exclude config files)
rsync -av --progress \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude 'logs' \
    --exclude '.git' \
    --exclude '.env' \
    --exclude '.env.production' \
    --exclude '.env.development' \
    --exclude 'ecosystem.config.js' \
    --exclude 'Staging_Download' \
    "$DEV_FOLDER/" "$PROJECT_ROOT/"

# Restore production .env files (don't overwrite)
print_status "Preserving production environment files..."

# Install/update dependencies
print_status "Updating dependencies..."

print_status "Updating server dependencies..."
cd "$PROJECT_ROOT/server"
if [ -f "package.json" ]; then
    npm install
    print_success "Server dependencies updated"
fi

print_status "Updating client dependencies..."
cd "$PROJECT_ROOT/clone-app"
if [ -f "package.json" ]; then
    npm install
    print_success "Client dependencies updated"
fi

# Build frontend
print_status "Building frontend for production..."
cd "$PROJECT_ROOT/clone-app"
if [ -f "package.json" ]; then
    npm run build
    print_success "Frontend built"
fi

# Restart PM2 if it was stopped
if [ "$PM2_STOPPED" = true ]; then
    print_status "Restarting PM2 processes..."
    cd "$PROJECT_ROOT/server"
    pm2 restart all --update-env
    print_success "PM2 processes restarted"
fi

# Summary
echo ""
echo "=========================================="
print_success "Sync Complete!"
echo "=========================================="
echo ""
echo "Production updated: $PROJECT_ROOT"
echo "Backup location: $BACKUP_FOLDER"
echo ""
echo "Next steps:"
echo "  1. Check production: pm2 status"
echo "  2. View logs: pm2 logs"
echo "  3. Test production: http://localhost:4000"
echo ""
echo "To rollback (if needed):"
echo "  cp -r $BACKUP_FOLDER/* $PROJECT_ROOT/"
echo ""
