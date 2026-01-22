#!/bin/bash

###############################################################################
# Dev Start Safe - Chạy Development trên ports khác (không conflict production)
# 
# Development ports:
# - Backend: 3001 (production: 3000)
# - Frontend: 4001 (production: 4000)
#
# Usage: ./dev-start-safe.sh
###############################################################################

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PROJECT_ROOT="/root/project"
SERVER_DIR="$PROJECT_ROOT/server"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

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

# Check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Kill process on port
kill_port() {
    local port=$1
    print_warning "Port $port is in use. Attempting to free it..."
    lsof -ti :$port | xargs kill -9 2>/dev/null || true
    sleep 1
}

# Create logs directory
mkdir -p "$SERVER_DIR/logs"
mkdir -p "$CLIENT_DIR/logs"

# Main
echo "=========================================="
echo "  Development Mode (Safe - No Conflict)"
echo "=========================================="
echo ""

# Check ports
print_status "Checking ports..."

if check_port 3001; then
    print_warning "Port 3001 (Backend Dev) is in use"
    read -p "Kill process on port 3001? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        kill_port 3001
    fi
fi

if check_port 4001; then
    print_warning "Port 4001 (Frontend Dev) is in use"
    read -p "Kill process on port 4001? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        kill_port 4001
    fi
fi

# Check production is still running
print_status "Checking production status..."
if pm2 list | grep -q "api.*online\|client.*online"; then
    print_success "Production is running (ports 3000, 4000)"
else
    print_warning "Production may not be running"
fi

# Install dependencies if needed
print_status "Checking dependencies..."
if [ ! -d "$SERVER_DIR/node_modules" ]; then
    print_status "Installing server dependencies..."
    cd "$SERVER_DIR"
    npm install
fi

if [ ! -d "$CLIENT_DIR/node_modules" ]; then
    print_status "Installing client dependencies..."
    cd "$CLIENT_DIR"
    npm install
fi

# Check for .env.development
if [ ! -f "$SERVER_DIR/.env.development" ]; then
    print_warning ".env.development not found!"
    if [ -f "$SERVER_DIR/.env.development.example" ]; then
        print_status "Creating .env.development from example..."
        cp "$SERVER_DIR/.env.development.example" "$SERVER_DIR/.env.development"
        print_warning "Please edit .env.development and configure your development database!"
        print_status "Then run: ./server/scripts/setup-dev-database.sh"
        read -p "Continue anyway? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        print_error ".env.development.example not found!"
        exit 1
    fi
fi

# Start Backend Dev
print_status "Starting Backend Dev (port 3001)..."
cd "$SERVER_DIR"
# Load .env.development if exists
if [ -f "$SERVER_DIR/.env.development" ]; then
    export $(cat "$SERVER_DIR/.env.development" | grep -v '^#' | grep -v '^$' | xargs)
fi
PORT=3001 NODE_ENV=development npm run dev > "$SERVER_DIR/logs/server-dev.log" 2>&1 &
SERVER_PID=$!
echo $SERVER_PID > "$SERVER_DIR/.server-dev.pid"

sleep 3
if ps -p $SERVER_PID > /dev/null; then
    print_success "Backend Dev started (PID: $SERVER_PID, Port: 3001)"
else
    print_error "Backend Dev failed to start"
    exit 1
fi

# Check for frontend .env.development
if [ ! -f "$CLIENT_DIR/.env.development" ]; then
    print_warning ".env.development not found in frontend!"
    if [ -f "$CLIENT_DIR/.env.development.example" ]; then
        print_status "Creating .env.development from example..."
        cp "$CLIENT_DIR/.env.development.example" "$CLIENT_DIR/.env.development"
        print_success "Created .env.development (you can edit it later)"
    fi
fi

# Start Frontend Dev
print_status "Starting Frontend Dev (port 4001)..."
cd "$CLIENT_DIR"
# Load .env.development if exists
if [ -f "$CLIENT_DIR/.env.development" ]; then
    export $(cat "$CLIENT_DIR/.env.development" | grep -v '^#' | grep -v '^$' | xargs)
fi
# Override with dev URLs if not set
export NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL:-http://localhost:3001}
export NEXT_PUBLIC_SOCKET_URL=${NEXT_PUBLIC_SOCKET_URL:-http://localhost:3001}
export NODE_ENV=development
npm run dev -- -p 4001 > "$CLIENT_DIR/logs/client-dev.log" 2>&1 &
CLIENT_PID=$!
echo $CLIENT_PID > "$CLIENT_DIR/.client-dev.pid"

sleep 5
if ps -p $CLIENT_PID > /dev/null; then
    print_success "Frontend Dev started (PID: $CLIENT_PID, Port: 4001)"
else
    print_error "Frontend Dev failed to start"
    exit 1
fi

# Summary
echo ""
echo "=========================================="
print_success "Development Mode Started!"
echo "=========================================="
echo ""
echo "Development URLs:"
echo "  • Backend Dev:  http://localhost:3001"
echo "  • Frontend Dev: http://localhost:4001"
echo ""
echo "Production URLs (still running):"
echo "  • Backend:      http://localhost:3000"
echo "  • Frontend:     http://localhost:4000"
echo ""
echo "Logs:"
echo "  • Backend Dev:  tail -f $SERVER_DIR/logs/server-dev.log"
echo "  • Frontend Dev: tail -f $CLIENT_DIR/logs/client-dev.log"
echo ""
echo "To stop development:"
echo "  • Press Ctrl+C"
echo "  • Or run: ./dev-stop-safe.sh"
echo ""

# Cleanup function
cleanup() {
    print_status "Stopping development services..."
    if [ -f "$SERVER_DIR/.server-dev.pid" ]; then
        SERVER_PID=$(cat "$SERVER_DIR/.server-dev.pid")
        kill $SERVER_PID 2>/dev/null || true
        rm -f "$SERVER_DIR/.server-dev.pid"
    fi
    
    if [ -f "$CLIENT_DIR/.client-dev.pid" ]; then
        CLIENT_PID=$(cat "$CLIENT_DIR/.client-dev.pid")
        kill $CLIENT_PID 2>/dev/null || true
        rm -f "$CLIENT_DIR/.client-dev.pid"
    fi
    print_success "Development services stopped"
}

trap cleanup EXIT INT TERM

# Keep running
print_status "Press Ctrl+C to stop development services..."
wait
