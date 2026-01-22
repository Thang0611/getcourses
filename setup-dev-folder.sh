#!/bin/bash

###############################################################################
# Setup Development Folder - Copy project sang folder dev để phát triển
# 
# Usage: ./setup-dev-folder.sh
# 
# Tạo folder /root/project-dev và copy source code vào đó
# Khi phát triển xong, dùng sync-to-production.sh để sync về production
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

# Check if dev folder already exists
if [ -d "$DEV_FOLDER" ]; then
    print_warning "Development folder already exists: $DEV_FOLDER"
    read -p "Delete and recreate? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_status "Removing existing dev folder..."
        rm -rf "$DEV_FOLDER"
    else
        print_error "Aborted. Please remove $DEV_FOLDER manually or choose different name."
        exit 1
    fi
fi

# Create dev folder
print_status "Creating development folder: $DEV_FOLDER"
mkdir -p "$DEV_FOLDER"

# Copy project files
print_status "Copying project files..."
print_warning "This may take a few minutes..."

# Exclude unnecessary files to save space
rsync -av --progress \
    --exclude 'node_modules' \
    --exclude '.next' \
    --exclude 'logs' \
    --exclude '.git' \
    --exclude '*.log' \
    --exclude '.env' \
    --exclude '.env.production' \
    --exclude 'Staging_Download' \
    "$PROJECT_ROOT/" "$DEV_FOLDER/"

# Create .env.development files
print_status "Creating development environment files..."

# Backend .env.development
if [ -f "$PROJECT_ROOT/server/.env" ]; then
    print_status "Creating server/.env.development..."
    cp "$PROJECT_ROOT/server/.env" "$DEV_FOLDER/server/.env.development"
    # Update port for development
    sed -i 's/PORT=3000/PORT=3001/' "$DEV_FOLDER/server/.env.development" 2>/dev/null || \
    sed -i 's/^PORT=.*/PORT=3001/' "$DEV_FOLDER/server/.env.development"
    sed -i 's/NODE_ENV=production/NODE_ENV=development/' "$DEV_FOLDER/server/.env.development" 2>/dev/null || \
    echo "NODE_ENV=development" >> "$DEV_FOLDER/server/.env.development"
fi

# Frontend .env.development
print_status "Creating clone-app/.env.development..."
cat > "$DEV_FOLDER/clone-app/.env.development" << EOF
# Development Environment
NODE_ENV=development

# API URLs - Development ports
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:4001

# NextAuth
NEXTAUTH_URL=http://localhost:4001
NEXTAUTH_SECRET=dev-secret-key-change-in-production
EOF

# Install dependencies in dev folder
print_status "Installing dependencies in development folder..."

print_status "Installing server dependencies..."
cd "$DEV_FOLDER/server"
if [ -f "package.json" ]; then
    npm install
    print_success "Server dependencies installed"
fi

print_status "Installing client dependencies..."
cd "$DEV_FOLDER/clone-app"
if [ -f "package.json" ]; then
    npm install
    print_success "Client dependencies installed"
fi

# Create README in dev folder
cat > "$DEV_FOLDER/README-DEV.md" << 'EOF'
# Development Folder

Folder này dùng để phát triển tính năng mới.

## Chạy Development

```bash
# Backend
cd /root/project-dev/server
PORT=3001 NODE_ENV=development npm run dev

# Frontend
cd /root/project-dev/clone-app
NEXT_PUBLIC_API_URL=http://localhost:3001 npm run dev -- -p 4001
```

## URLs

- Backend Dev: http://localhost:3001
- Frontend Dev: http://localhost:4001
- Production Backend: http://localhost:3000 (vẫn chạy)
- Production Frontend: http://localhost:4000 (vẫn chạy)

## Sync Về Production

Sau khi test xong, chạy:
```bash
/root/project/sync-to-production.sh
```

⚠️ **Lưu ý**: Script sẽ backup production trước khi sync!
EOF

# Summary
echo ""
echo "=========================================="
print_success "Development Folder Setup Complete!"
echo "=========================================="
echo ""
echo "Development folder: $DEV_FOLDER"
echo ""
echo "Next steps:"
echo "  1. cd $DEV_FOLDER"
echo "  2. Edit code in development folder"
echo "  3. Test on http://localhost:4001"
echo "  4. When done, run: /root/project/sync-to-production.sh"
echo ""
echo "⚠️  Production folder ($PROJECT_ROOT) is unchanged"
echo "⚠️  Development runs on ports 3001, 4001 (production: 3000, 4000)"
echo ""
