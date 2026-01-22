#!/bin/bash

###############################################################################
# Setup Development Environment
# 
# Tự động setup môi trường development:
# 1. Tạo .env.development từ example
# 2. Tạo development database
# 3. Hướng dẫn cấu hình
#
# Usage: ./setup-dev-env.sh
###############################################################################

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

PROJECT_ROOT="/root/project"
SERVER_DIR="$PROJECT_ROOT/server"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

echo "=========================================="
echo "  Development Environment Setup"
echo "=========================================="
echo ""

# Step 1: Check Git
print_status "Step 1: Checking Git..."
if [ -d "$PROJECT_ROOT/.git" ]; then
    CURRENT_BRANCH=$(git -C "$PROJECT_ROOT" branch --show-current 2>/dev/null || echo "unknown")
    print_success "Git repository found (branch: $CURRENT_BRANCH)"
    
    if [ "$CURRENT_BRANCH" != "development" ]; then
        print_warning "Not on development branch. Current: $CURRENT_BRANCH"
        read -p "Switch to development branch? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            git -C "$PROJECT_ROOT" checkout -b development 2>/dev/null || git -C "$PROJECT_ROOT" checkout development
            print_success "Switched to development branch"
        fi
    fi
else
    print_warning "Git repository not found. Initializing..."
    git -C "$PROJECT_ROOT" init
    git -C "$PROJECT_ROOT" branch -m main
    git -C "$PROJECT_ROOT" checkout -b development
    print_success "Git initialized with development branch"
fi

# Step 2: Create .env.development for server
print_status "Step 2: Setting up server .env.development..."
if [ ! -f "$SERVER_DIR/.env.development" ]; then
    if [ -f "$SERVER_DIR/.env.development.example" ]; then
        cp "$SERVER_DIR/.env.development.example" "$SERVER_DIR/.env.development"
        print_success "Created .env.development from example"
    else
        print_warning ".env.development.example not found. Creating template..."
        cat > "$SERVER_DIR/.env.development" << 'EOF'
# Development Environment
NODE_ENV=development
PORT=3001

# Development Database (TẠO MỚI - KHÔNG DÙNG CHUNG VỚI PRODUCTION)
DB_HOST=localhost
DB_NAME=udemy_bot_dev
DB_USER=root
DB_PASSWORD=your_password_here

# CORS
CORS_ORIGIN=http://localhost:4001,http://localhost:4000

# Frontend
FRONTEND_URL=http://localhost:4001

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Logging
LOG_LEVEL=debug
ENABLE_DB_SYNC=false
TRUST_PROXY=false
EOF
        print_success "Created .env.development template"
    fi
    print_warning "Please edit $SERVER_DIR/.env.development and set your database credentials!"
else
    print_success ".env.development already exists"
fi

# Step 3: Create .env.development for client
print_status "Step 3: Setting up client .env.development..."
if [ ! -f "$CLIENT_DIR/.env.development" ]; then
    if [ -f "$CLIENT_DIR/.env.development.example" ]; then
        cp "$CLIENT_DIR/.env.development.example" "$CLIENT_DIR/.env.development"
        print_success "Created .env.development from example"
    else
        print_warning ".env.development.example not found. Creating template..."
        cat > "$CLIENT_DIR/.env.development" << 'EOF'
# Development Environment
NODE_ENV=development

# API URLs
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SOCKET_URL=http://localhost:3001
NEXT_PUBLIC_SITE_URL=http://localhost:4001

# NextAuth
NEXTAUTH_URL=http://localhost:4001
NEXTAUTH_SECRET=dev-secret-key-change-in-production
EOF
        print_success "Created .env.development template"
    fi
else
    print_success ".env.development already exists"
fi

# Step 4: Setup database
print_status "Step 4: Setting up development database..."
read -p "Do you want to setup development database now? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    if [ -f "$SERVER_DIR/scripts/setup-dev-database.sh" ]; then
        cd "$SERVER_DIR"
        ./scripts/setup-dev-database.sh
    else
        print_error "setup-dev-database.sh not found!"
        print_status "You can setup database manually later"
    fi
else
    print_status "Skipping database setup. Run later: ./server/scripts/setup-dev-database.sh"
fi

# Summary
echo ""
echo "=========================================="
print_success "Setup Complete!"
echo "=========================================="
echo ""
print_status "Next steps:"
echo ""
echo "1. Edit database credentials:"
echo "   nano $SERVER_DIR/.env.development"
echo ""
echo "2. Setup development database:"
echo "   cd $SERVER_DIR"
echo "   ./scripts/setup-dev-database.sh"
echo ""
echo "3. Start development mode:"
echo "   cd $PROJECT_ROOT"
echo "   ./dev-start-safe.sh"
echo ""
print_status "See HUONG_DAN_GIT_VA_DATABASE.md for detailed guide"
