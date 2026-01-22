# 🔧 Production WebSocket Connection Fix

## 🐛 Issue

WebSocket connection to `wss://api.khoahocgiare.info/socket.io/` is failing.

**Error:**
```
WebSocket connection to 'wss://api.khoahocgiare.info/socket.io/?EIO=4&transport=websocket' failed
[Socket] ❌ Connection error: websocket error
```

---

## ✅ Solutions

### Solution 1: Verify Nginx WebSocket Configuration

The most common issue is that Nginx needs special configuration to support WebSocket upgrades.

**Check Nginx config** (`/etc/nginx/sites-available/api.khoahocgiare.info`):

```nginx
server {
    listen 443 ssl http2;
    server_name api.khoahocgiare.info;

    # SSL configuration
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    # WebSocket upgrade headers
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        
        # WebSocket upgrade headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # Standard proxy headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket timeouts
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }

    # Regular API routes
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**After updating Nginx:**
```bash
sudo nginx -t  # Test configuration
sudo systemctl reload nginx  # Reload Nginx
```

---

### Solution 2: Verify Backend WebSocket Server is Running

**Check if WebSocket is initialized:**

```bash
# Check server logs
pm2 logs backend | grep -i websocket

# Should see:
# [WebSocket] Server initialized
# [WebSocket] Redis-to-WebSocket bridge established
```

**If not running, restart backend:**
```bash
cd /root/project/server
pm2 restart backend
```

---

### Solution 3: Check CORS Configuration

**Verify backend allows your frontend domain:**

Check `/root/project/server/.env`:
```bash
FRONTEND_URL=https://khoahocgiare.info
CORS_ORIGIN=https://khoahocgiare.info,http://khoahocgiare.info,https://www.khoahocgiare.info,http://www.khoahocgiare.info
```

**Verify WebSocket CORS in code:**
The WebSocket server should allow:
- `https://khoahocgiare.info`
- `https://www.khoahocgiare.info`

---

### Solution 4: Test WebSocket Connection Directly

**Using wscat (install: `npm install -g wscat`):**
```bash
wscat -c wss://api.khoahocgiare.info/socket.io/?EIO=4&transport=websocket
```

**Using curl:**
```bash
curl -i -N \
  -H "Connection: Upgrade" \
  -H "Upgrade: websocket" \
  -H "Sec-WebSocket-Version: 13" \
  -H "Sec-WebSocket-Key: test" \
  https://api.khoahocgiare.info/socket.io/?EIO=4&transport=websocket
```

---

### Solution 5: Check SSL Certificate

**Verify SSL certificate is valid:**
```bash
openssl s_client -connect api.khoahocgiare.info:443 -showcerts
```

**Check certificate expiration:**
```bash
echo | openssl s_client -connect api.khoahocgiare.info:443 2>/dev/null | openssl x509 -noout -dates
```

---

## 🔍 Diagnostic Commands

### 1. Check if WebSocket server is listening:
```bash
netstat -tulnp | grep :3000
# Should show Node.js process listening on port 3000
```

### 2. Check Nginx error logs:
```bash
sudo tail -f /var/log/nginx/error.log
```

### 3. Check backend logs:
```bash
pm2 logs backend --lines 50 | grep -i websocket
```

### 4. Test from browser console:
```javascript
// Open browser console on khoahocgiare.info
const socket = io('https://api.khoahocgiare.info', {
  path: '/socket.io',
  transports: ['websocket', 'polling']
});

socket.on('connect', () => console.log('Connected:', socket.id));
socket.on('error', (err) => console.error('Error:', err));
socket.on('connect_error', (err) => console.error('Connect Error:', err));
```

---

## 📋 Checklist

- [ ] Nginx is configured with WebSocket upgrade headers
- [ ] Backend WebSocket server is running (check PM2)
- [ ] CORS allows `khoahocgiare.info` domain
- [ ] SSL certificate is valid and not expired
- [ ] Port 3000 is accessible (not blocked by firewall)
- [ ] Redis is running (required for WebSocket bridge)
- [ ] Backend logs show "WebSocket Server initialized"

---

## 🚀 Quick Fix Script

```bash
#!/bin/bash
# Quick fix for production WebSocket

echo "1. Checking backend status..."
pm2 status backend

echo "2. Restarting backend..."
pm2 restart backend

echo "3. Checking Nginx config..."
sudo nginx -t

echo "4. Reloading Nginx..."
sudo systemctl reload nginx

echo "5. Testing WebSocket endpoint..."
curl -I https://api.khoahocgiare.info/socket.io/

echo "✅ Done! Check browser console for WebSocket connection"
```

---

## 🎯 Most Likely Issue

**90% of the time, it's the Nginx configuration missing WebSocket upgrade headers.**

Make sure your Nginx config has:
```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
```

And the location block for `/socket.io/` is configured correctly.

---

## 📞 Still Not Working?

1. Check browser Network tab → WS filter → See the exact error
2. Check browser Console for detailed error messages
3. Check server logs: `pm2 logs backend`
4. Check Nginx logs: `sudo tail -f /var/log/nginx/error.log`
5. Verify Redis is running: `redis-cli ping`
