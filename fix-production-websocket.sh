#!/bin/bash

###############################################################################
# Production WebSocket Fix Script
# 
# This script helps fix WebSocket connection issues in production
###############################################################################

set -e

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║     Production WebSocket Connection Fix                      ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check 1: Backend Status
echo "1. Checking Backend Status..."
if pm2 list | grep -q "backend.*online"; then
    echo -e "${GREEN}   ✓ Backend is running${NC}"
    pm2 list | grep backend
else
    echo -e "${RED}   ✗ Backend is not running${NC}"
    echo "   Starting backend..."
    cd /root/project/server
    pm2 start ecosystem.config.js --only backend
fi
echo ""

# Check 2: Redis
echo "2. Checking Redis..."
if redis-cli ping >/dev/null 2>&1; then
    echo -e "${GREEN}   ✓ Redis is running${NC}"
else
    echo -e "${RED}   ✗ Redis is not running${NC}"
    echo "   Please start Redis: sudo systemctl start redis-server"
    exit 1
fi
echo ""

# Check 3: Nginx Configuration
echo "3. Checking Nginx WebSocket Configuration..."
NGINX_CONFIG="/etc/nginx/sites-available/api.khoahocgiare.info"
if [ -f "$NGINX_CONFIG" ]; then
    if grep -q "proxy_set_header Upgrade" "$NGINX_CONFIG" && grep -q "socket.io" "$NGINX_CONFIG"; then
        echo -e "${GREEN}   ✓ Nginx WebSocket config found${NC}"
    else
        echo -e "${YELLOW}   ⚠ Nginx config exists but may be missing WebSocket headers${NC}"
        echo ""
        echo "   Add this to your Nginx config for /socket.io/ location:"
        echo ""
        echo "   location /socket.io/ {"
        echo "       proxy_pass http://localhost:3000;"
        echo "       proxy_http_version 1.1;"
        echo "       proxy_set_header Upgrade \$http_upgrade;"
        echo "       proxy_set_header Connection \"upgrade\";"
        echo "       proxy_set_header Host \$host;"
        echo "       proxy_set_header X-Real-IP \$remote_addr;"
        echo "       proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;"
        echo "       proxy_set_header X-Forwarded-Proto \$scheme;"
        echo "       proxy_read_timeout 86400;"
        echo "       proxy_send_timeout 86400;"
        echo "   }"
        echo ""
    fi
else
    echo -e "${YELLOW}   ⚠ Nginx config not found at $NGINX_CONFIG${NC}"
    echo "   Check: /etc/nginx/sites-enabled/api.khoahocgiare.info"
fi
echo ""

# Check 4: Test Direct Connection (bypassing Nginx)
echo "4. Testing Direct Backend Connection..."
if curl -s http://localhost:3000/ | grep -q "status"; then
    echo -e "${GREEN}   ✓ Backend is accessible on port 3000${NC}"
else
    echo -e "${RED}   ✗ Backend is not accessible on port 3000${NC}"
fi
echo ""

# Check 5: WebSocket Server Initialization
echo "5. Checking WebSocket Server Logs..."
if pm2 logs backend --lines 20 --nostream | grep -q "WebSocket.*initialized"; then
    echo -e "${GREEN}   ✓ WebSocket server initialized${NC}"
else
    echo -e "${YELLOW}   ⚠ WebSocket initialization not found in logs${NC}"
    echo "   Check: pm2 logs backend | grep -i websocket"
fi
echo ""

# Summary
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📋 NEXT STEPS:"
echo ""
echo "1. If Nginx config needs updating:"
echo "   sudo nano /etc/nginx/sites-available/api.khoahocgiare.info"
echo "   (Add WebSocket location block as shown above)"
echo ""
echo "2. Test Nginx config:"
echo "   sudo nginx -t"
echo ""
echo "3. Reload Nginx:"
echo "   sudo systemctl reload nginx"
echo ""
echo "4. Restart backend (if needed):"
echo "   pm2 restart backend"
echo ""
echo "5. Test WebSocket connection:"
echo "   Open browser console on khoahocgiare.info"
echo "   Check for WebSocket connection errors"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
