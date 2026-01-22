#!/bin/bash

###############################################################################
# Dev & Test Kit - One-Click Setup Script
# 
# This script sets up and starts the entire development stack:
# - Installs dependencies for Server and Client
# - Checks Redis connection
# - Starts both Server and Client concurrently
#
# Usage: ./dev-start.sh
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project paths
PROJECT_ROOT="/root/project"
SERVER_DIR="$PROJECT_ROOT/server"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

# Function to print colored output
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

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check Redis connection
check_redis() {
    print_status "Checking Redis connection..."
    
    if ! command_exists redis-cli; then
        print_warning "redis-cli not found. Please install Redis first."
        print_warning "Install: sudo apt-get install redis-server"
        return 1
    fi
    
    # Try to ping Redis
    if redis-cli ping >/dev/null 2>&1; then
        print_success "Redis is running and accessible"
        
        # Get Redis info
        REDIS_HOST="${REDIS_HOST:-localhost}"
        REDIS_PORT="${REDIS_PORT:-6379}"
        print_status "Redis: $REDIS_HOST:$REDIS_PORT"
        return 0
    else
        print_error "Redis is not running or not accessible"
        print_warning "Please start Redis: sudo systemctl start redis-server"
        print_warning "Or: redis-server --daemonize yes"
        return 1
    fi
}

# Function to install server dependencies
install_server_deps() {
    print_status "Installing Server dependencies..."
    cd "$SERVER_DIR"
    
    if [ ! -f "package.json" ]; then
        print_error "package.json not found in $SERVER_DIR"
        return 1
    fi
    
    if [ ! -d "node_modules" ]; then
        print_status "Running npm install in server directory..."
        npm install
        print_success "Server dependencies installed"
    else
        print_success "Server dependencies already installed (skipping)"
    fi
}

# Function to install client dependencies
install_client_deps() {
    print_status "Installing Client dependencies..."
    cd "$CLIENT_DIR"
    
    if [ ! -f "package.json" ]; then
        print_error "package.json not found in $CLIENT_DIR"
        return 1
    fi
    
    if [ ! -d "node_modules" ]; then
        print_status "Running npm install in client directory..."
        npm install
        print_success "Client dependencies installed"
    else
        print_success "Client dependencies already installed (skipping)"
    fi
}

# Function to check if port is in use
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0  # Port is in use
    else
        return 1  # Port is free
    fi
}

# Function to kill process on port
kill_port() {
    local port=$1
    print_warning "Port $port is in use. Attempting to free it..."
    lsof -ti :$port | xargs kill -9 2>/dev/null || true
    sleep 1
}

# Function to start server
start_server() {
    print_status "Starting Server (port 3000)..."
    cd "$SERVER_DIR"
    
    # Check if port 3000 is in use
    if check_port 3000; then
        print_warning "Port 3000 is already in use"
        read -p "Kill process on port 3000? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            kill_port 3000
        else
            print_error "Cannot start server. Port 3000 is in use."
            return 1
        fi
    fi
    
    # Start server in background
    print_status "Starting server with: npm run dev"
    npm run dev > "$SERVER_DIR/logs/server-dev.log" 2>&1 &
    SERVER_PID=$!
    echo $SERVER_PID > "$SERVER_DIR/.server.pid"
    
    # Wait a bit and check if server started
    sleep 3
    if ps -p $SERVER_PID > /dev/null; then
        print_success "Server started (PID: $SERVER_PID)"
        print_status "Server logs: tail -f $SERVER_DIR/logs/server-dev.log"
    else
        print_error "Server failed to start. Check logs: $SERVER_DIR/logs/server-dev.log"
        return 1
    fi
}

# Function to start client
start_client() {
    print_status "Starting Client (port 4000)..."
    cd "$CLIENT_DIR"
    
    # Check if port 4000 is in use
    if check_port 4000; then
        print_warning "Port 4000 is already in use"
        read -p "Kill process on port 4000? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            kill_port 4000
        else
            print_error "Cannot start client. Port 4000 is in use."
            return 1
        fi
    fi
    
    # Start client in background
    print_status "Starting client with: npm run dev"
    npm run dev > "$CLIENT_DIR/logs/client-dev.log" 2>&1 &
    CLIENT_PID=$!
    echo $CLIENT_PID > "$CLIENT_DIR/.client.pid"
    
    # Wait a bit and check if client started
    sleep 5
    if ps -p $CLIENT_PID > /dev/null; then
        print_success "Client started (PID: $CLIENT_PID)"
        print_status "Client logs: tail -f $CLIENT_DIR/logs/client-dev.log"
    else
        print_error "Client failed to start. Check logs: $CLIENT_DIR/logs/client-dev.log"
        return 1
    fi
}

# Function to create logs directory
create_logs_dir() {
    mkdir -p "$SERVER_DIR/logs"
    mkdir -p "$CLIENT_DIR/logs"
}

# Function to cleanup on exit
cleanup() {
    print_status "Cleaning up..."
    if [ -f "$SERVER_DIR/.server.pid" ]; then
        SERVER_PID=$(cat "$SERVER_DIR/.server.pid")
        if ps -p $SERVER_PID > /dev/null 2>&1; then
            kill $SERVER_PID 2>/dev/null || true
        fi
        rm -f "$SERVER_DIR/.server.pid"
    fi
    
    if [ -f "$CLIENT_DIR/.client.pid" ]; then
        CLIENT_PID=$(cat "$CLIENT_DIR/.client.pid")
        if ps -p $CLIENT_PID > /dev/null 2>&1; then
            kill $CLIENT_PID 2>/dev/null || true
        fi
        rm -f "$CLIENT_DIR/.client.pid"
    fi
}

# Trap cleanup on script exit
trap cleanup EXIT INT TERM

# Main execution
main() {
    echo "=========================================="
    echo "  Dev & Test Kit - One-Click Setup"
    echo "=========================================="
    echo ""
    
    # Create logs directories
    create_logs_dir
    
    # Check prerequisites
    print_status "Checking prerequisites..."
    
    if ! command_exists node; then
        print_error "Node.js is not installed"
        exit 1
    fi
    
    if ! command_exists npm; then
        print_error "npm is not installed"
        exit 1
    fi
    
    print_success "Node.js $(node -v)"
    print_success "npm $(npm -v)"
    echo ""
    
    # Check Redis (warning only, don't fail)
    if ! check_redis; then
        print_warning "Redis check failed, but continuing..."
    fi
    echo ""
    
    # Install dependencies
    print_status "Installing dependencies..."
    install_server_deps
    install_client_deps
    echo ""
    
    # Start services
    print_status "Starting services..."
    start_server
    echo ""
    start_client
    echo ""
    
    # Summary
    echo "=========================================="
    print_success "Setup Complete!"
    echo "=========================================="
    echo ""
    echo "Services running:"
    echo "  • Server:  http://localhost:3000"
    echo "  • Client:  http://localhost:4000"
    echo ""
    echo "Logs:"
    echo "  • Server:  tail -f $SERVER_DIR/logs/server-dev.log"
    echo "  • Client:  tail -f $CLIENT_DIR/logs/client-dev.log"
    echo ""
    echo "To stop services:"
    echo "  • Press Ctrl+C or run: ./dev-stop.sh"
    echo ""
    echo "To test WebSocket:"
    echo "  • Run: node server/scripts/simulate-download.js"
    echo ""
    
    # Keep script running
    print_status "Press Ctrl+C to stop all services..."
    wait
}

# Run main function
main
