#!/bin/bash

###############################################################################
# Dev Stop Safe - Dừng Development services
# 
# Usage: ./dev-stop-safe.sh
###############################################################################

PROJECT_ROOT="/root/project"
SERVER_DIR="$PROJECT_ROOT/server"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

# Colors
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

print_status "Stopping development services..."

# Stop Backend Dev
if [ -f "$SERVER_DIR/.server-dev.pid" ]; then
    SERVER_PID=$(cat "$SERVER_DIR/.server-dev.pid")
    if ps -p $SERVER_PID > /dev/null 2>&1; then
        kill $SERVER_PID 2>/dev/null || true
        print_success "Backend Dev stopped (PID: $SERVER_PID)"
    else
        print_warning "Backend Dev process not found"
    fi
    rm -f "$SERVER_DIR/.server-dev.pid"
else
    print_warning "Backend Dev PID file not found"
fi

# Stop Frontend Dev
if [ -f "$CLIENT_DIR/.client-dev.pid" ]; then
    CLIENT_PID=$(cat "$CLIENT_DIR/.client-dev.pid")
    if ps -p $CLIENT_PID > /dev/null 2>&1; then
        kill $CLIENT_PID 2>/dev/null || true
        print_success "Frontend Dev stopped (PID: $CLIENT_PID)"
    else
        print_warning "Frontend Dev process not found"
    fi
    rm -f "$CLIENT_DIR/.client-dev.pid"
else
    print_warning "Frontend Dev PID file not found"
fi

# Kill any remaining processes on dev ports
if lsof -Pi :3001 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_warning "Killing remaining process on port 3001..."
    lsof -ti :3001 | xargs kill -9 2>/dev/null || true
fi

if lsof -Pi :4001 -sTCP:LISTEN -t >/dev/null 2>&1; then
    print_warning "Killing remaining process on port 4001..."
    lsof -ti :4001 | xargs kill -9 2>/dev/null || true
fi

print_success "Development services stopped"
print_status "Production services are still running (check with: pm2 status)"
