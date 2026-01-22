#!/bin/bash

echo "=================================="
echo "🔍 Production Status Check"
echo "=================================="
echo ""

echo "📊 PM2 Services:"
pm2 status
echo ""

echo "🌐 Ports:"
netstat -tlnp | grep -E ":(3000|4000)" || echo "No services on 3000/4000"
echo ""

echo "🔌 WebSocket Status:"
pm2 logs backend --lines 5 --nostream | grep -i websocket || echo "No WebSocket logs found"
echo ""

echo "📝 Environment:"
echo "Backend NODE_ENV: $(grep NODE_ENV /root/project/server/.env | cut -d'=' -f2)"
echo "Frontend API URL: $(grep NEXT_PUBLIC_API_URL /root/project/clone-app/.env.production | cut -d'=' -f2)"
echo ""

echo "✅ Check complete!"
