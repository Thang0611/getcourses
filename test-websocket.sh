#!/bin/bash

echo "=================================="
echo "🧪 WebSocket Connection Test"
echo "=================================="
echo ""

# Test 1: Check if WebSocket server is running
echo "1️⃣ Checking WebSocket Server..."
if pm2 list | grep -q "backend.*online"; then
    echo "   ✅ Backend is running"
else
    echo "   ❌ Backend is not running"
    exit 1
fi

# Test 2: Check WebSocket initialization in logs
echo ""
echo "2️⃣ Checking WebSocket Initialization..."
WS_INIT=$(pm2 logs backend --lines 50 --nostream 2>/dev/null | grep -i "websocket.*initialized" | tail -1)
if [ -n "$WS_INIT" ]; then
    echo "   ✅ WebSocket initialized"
    echo "   $WS_INIT"
else
    echo "   ⚠️  WebSocket initialization not found in logs"
fi

# Test 3: Check Redis connection
echo ""
echo "3️⃣ Checking Redis Connection..."
REDIS_CONN=$(pm2 logs backend --lines 50 --nostream 2>/dev/null | grep -i "redis.*connected" | tail -1)
if [ -n "$REDIS_CONN" ]; then
    echo "   ✅ Redis connected"
else
    echo "   ⚠️  Redis connection not found in logs"
fi

# Test 4: Check for recent WebSocket events
echo ""
echo "4️⃣ Recent WebSocket Events (last 20 lines)..."
pm2 logs backend --lines 20 --nostream 2>/dev/null | grep -E "WebSocket|subscribe|Broadcast" | tail -10

# Test 5: Test Redis Pub/Sub manually
echo ""
echo "5️⃣ Testing Redis Pub/Sub..."
echo "   Publishing test message to order:999:progress..."
redis-cli PUBLISH "order:999:progress" '{"orderId":999,"percent":50,"currentFile":"test.mp4","timestamp":'$(date +%s000)'}' > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "   ✅ Message published successfully"
    echo "   (Check backend logs for 'Broadcasted to room')"
else
    echo "   ❌ Failed to publish (Redis may not be running)"
fi

# Test 6: Check frontend build
echo ""
echo "6️⃣ Checking Frontend Build..."
if [ -d "/root/project/clone-app/.next" ]; then
    echo "   ✅ Frontend built successfully"
else
    echo "   ❌ Frontend not built"
fi

echo ""
echo "=================================="
echo "📋 Next Steps:"
echo "=================================="
echo ""
echo "1. Open browser DevTools → Console"
echo "2. Navigate to Admin Dashboard"
echo "3. Look for these logs:"
echo "   - [Socket] ✅ Connected to server"
echo "   - [Socket] ✅ Subscribed to order:XXX"
echo "   - [AdminOrders] 📊 Progress event received"
echo ""
echo "4. Check backend logs:"
echo "   pm2 logs backend | grep WebSocket"
echo ""
echo "5. Enable debug mode (optional):"
echo "   echo 'ENABLE_WS_DEBUG=true' >> /root/project/server/.env"
echo "   pm2 restart backend --update-env"
echo ""
