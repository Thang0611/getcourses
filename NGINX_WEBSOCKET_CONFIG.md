# Nginx WebSocket Configuration for Production

## Required Nginx Configuration

Add this to your Nginx configuration file for `api.khoahocgiare.info`:

```nginx
server {
    listen 443 ssl http2;
    server_name api.khoahocgiare.info;

    # SSL configuration (your existing SSL settings)
    ssl_certificate /path/to/your/cert.pem;
    ssl_certificate_key /path/to/your/key.pem;

    # ============================================
    # WebSocket Configuration for Socket.io
    # ============================================
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        
        # CRITICAL: WebSocket upgrade headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # Standard proxy headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket timeouts (important for long-lived connections)
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
        
        # Buffer settings
        proxy_buffering off;
    }

    # ============================================
    # Regular API Routes
    # ============================================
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

## Key Points

### 1. **WebSocket Upgrade Headers** (CRITICAL)
```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
```
These headers are **required** for WebSocket connections to work through Nginx.

### 2. **Long Timeouts**
```nginx
proxy_read_timeout 86400;  # 24 hours
proxy_send_timeout 86400; # 24 hours
```
WebSocket connections are long-lived, so timeouts need to be extended.

### 3. **Disable Buffering**
```nginx
proxy_buffering off;
```
Prevents Nginx from buffering WebSocket messages.

## How to Apply

### Step 1: Edit Nginx Config
```bash
sudo nano /etc/nginx/sites-available/api.khoahocgiare.info
```

### Step 2: Add WebSocket Location Block
Add the `/socket.io/` location block shown above (before or after your existing `/` location block).

### Step 3: Test Configuration
```bash
sudo nginx -t
```

### Step 4: Reload Nginx
```bash
sudo systemctl reload nginx
```

### Step 5: Verify
```bash
# Check if WebSocket endpoint responds
curl -I https://api.khoahocgiare.info/socket.io/

# Should return HTTP 400 (expected - it's a WebSocket endpoint)
# If you get 502 or 503, there's a proxy issue
```

## Troubleshooting

### Issue: 502 Bad Gateway
**Cause**: Backend not running or not accessible on port 3000

**Fix**:
```bash
# Check if backend is running
pm2 status backend

# Check if port 3000 is listening
netstat -tulnp | grep :3000

# Restart backend if needed
pm2 restart backend
```

### Issue: 404 Not Found
**Cause**: Location block not matching or wrong path

**Fix**:
- Ensure location is `/socket.io/` (with trailing slash)
- Check that `proxy_pass` points to `http://localhost:3000` (not `http://localhost:3000/`)

### Issue: Connection Timeout
**Cause**: Firewall blocking or backend not responding

**Fix**:
```bash
# Test direct connection
curl http://localhost:3000/

# Check firewall
sudo ufw status
```

### Issue: WebSocket Still Fails After Config
**Cause**: Browser cache or Nginx not reloaded

**Fix**:
1. Hard refresh browser (Ctrl+Shift+R)
2. Clear browser cache
3. Verify Nginx reloaded: `sudo systemctl status nginx`
4. Check Nginx error logs: `sudo tail -f /var/log/nginx/error.log`

## Testing WebSocket Connection

### From Browser Console:
```javascript
const socket = io('https://api.khoahocgiare.info', {
  path: '/socket.io',
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('✅ Connected:', socket.id);
});

socket.on('error', (err) => {
  console.error('❌ Error:', err);
});

socket.on('connect_error', (err) => {
  console.error('❌ Connect Error:', err);
});
```

### Using wscat:
```bash
wscat -c wss://api.khoahocgiare.info/socket.io/?EIO=4&transport=websocket
```

## Complete Example Config

Here's a complete example for reference:

```nginx
# /etc/nginx/sites-available/api.khoahocgiare.info

upstream backend {
    server localhost:3000;
}

server {
    listen 80;
    server_name api.khoahocgiare.info;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.khoahocgiare.info;

    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/api.khoahocgiare.info/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.khoahocgiare.info/privkey.pem;
    
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # WebSocket for Socket.io
    location /socket.io/ {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
        proxy_buffering off;
    }

    # API Routes
    location / {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## Verification Checklist

- [ ] Nginx config includes `/socket.io/` location block
- [ ] WebSocket upgrade headers are present
- [ ] Timeouts are set to 86400
- [ ] `proxy_buffering off` is set
- [ ] Nginx config test passes: `sudo nginx -t`
- [ ] Nginx reloaded: `sudo systemctl reload nginx`
- [ ] Backend is running: `pm2 status backend`
- [ ] Port 3000 is accessible: `curl http://localhost:3000/`
- [ ] Browser console shows WebSocket connection success

---

**After applying this configuration, your WebSocket connections should work!** 🎉
