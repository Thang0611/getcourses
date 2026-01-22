#!/bin/bash

###############################################################################
# Dev & Test Kit - Stop Script
# 
# Stops all development services (Server and Client)
#
# Usage: ./dev-stop.sh
###############################################################################

PROJECT_ROOT="/root/project"
SERVER_DIR="$PROJECT_ROOT/server"
CLIENT_DIR="$PROJECT_ROOT/clone-app"

echo "Stopping development services..."

# Stop server
if [ -f "$SERVER_DIR/.server.pid" ]; then
    SERVER_PID=$(cat "$SERVER_DIR/.server.pid")
    if ps -p $SERVER_PID > /dev/null 2>&1; then
        echo "Stopping server (PID: $SERVER_PID)..."
        kill $SERVER_PID 2>/dev/null || true
        rm -f "$SERVER_DIR/.server.pid"
        echo "✓ Server stopped"
    else
        rm -f "$SERVER_DIR/.server.pid"
    fi
fi

# Stop client
if [ -f "$CLIENT_DIR/.client.pid" ]; then
    CLIENT_PID=$(cat "$CLIENT_DIR/.client.pid")
    if ps -p $CLIENT_PID > /dev/null 2>&1; then
        echo "Stopping client (PID: $CLIENT_PID)..."
        kill $CLIENT_PID 2>/dev/null || true
        rm -f "$CLIENT_DIR/.client.pid"
        echo "✓ Client stopped"
    else
        rm -f "$CLIENT_DIR/.client.pid"
    fi
fi

# Also kill any processes on ports 3000 and 4000
echo "Cleaning up ports..."
lsof -ti :3000 | xargs kill -9 2>/dev/null || true
lsof -ti :4000 | xargs kill -9 2>/dev/null || true

echo "✓ All services stopped"
