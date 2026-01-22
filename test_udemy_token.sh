#!/bin/bash

echo "=================================="
echo "🔍 Test Udemy Token & Cookie"
echo "=================================="
echo ""

# Get token from .env
TOKEN=$(grep UDEMY_TOKEN /root/project/server/.env | cut -d'=' -f2)
COOKIE_FILE="/root/project/server/cookies.txt"

echo "📝 Token hiện tại:"
echo "${TOKEN:0:20}..." # Show first 20 chars only
echo ""

# Test 1: Test token với www.udemy.com
echo "🧪 Test 1: Token với www.udemy.com"
echo "-----------------------------------"
RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/json" \
  https://www.udemy.com/api-2.0/users/me/)

HTTP_CODE=$(echo "$RESPONSE" | grep "HTTP_CODE" | cut -d':' -f2)
BODY=$(echo "$RESPONSE" | sed '/HTTP_CODE/d')

if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Token VALID - www.udemy.com"
    echo "Response: $(echo $BODY | head -c 100)..."
elif [ "$HTTP_CODE" = "403" ]; then
    echo "❌ Token INVALID hoặc hết hạn - 403 Forbidden"
    echo "⚠️  Cần refresh token!"
elif [ "$HTTP_CODE" = "401" ]; then
    echo "❌ Token không hợp lệ - 401 Unauthorized"
    echo "⚠️  Cần refresh token!"
else
    echo "⚠️  HTTP $HTTP_CODE - Có vấn đề với token"
fi
echo ""

# Test 2: Test cookie với samsungu.udemy.com
if [ -f "$COOKIE_FILE" ]; then
    echo "🧪 Test 2: Cookie với samsungu.udemy.com"
    echo "-----------------------------------"
    COOKIE=$(cat "$COOKIE_FILE" | tr -d '\n')
    
    RESPONSE2=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
      -H "Cookie: $COOKIE" \
      -H "Accept: application/json" \
      https://samsungu.udemy.com/api-2.0/users/me/)
    
    HTTP_CODE2=$(echo "$RESPONSE2" | grep "HTTP_CODE" | cut -d':' -f2)
    BODY2=$(echo "$RESPONSE2" | sed '/HTTP_CODE/d')
    
    if [ "$HTTP_CODE2" = "200" ]; then
        echo "✅ Cookie VALID - samsungu.udemy.com"
        echo "Response: $(echo $BODY2 | head -c 100)..."
    elif [ "$HTTP_CODE2" = "403" ]; then
        echo "❌ Cookie INVALID hoặc hết hạn - 403 Forbidden"
        echo "⚠️  Cần refresh cookie!"
    elif [ "$HTTP_CODE2" = "401" ]; then
        echo "❌ Cookie không hợp lệ - 401 Unauthorized"
        echo "⚠️  Cần refresh cookie!"
    else
        echo "⚠️  HTTP $HTTP_CODE2 - Có vấn đề với cookie"
    fi
else
    echo "⚠️  Cookie file không tồn tại: $COOKIE_FILE"
fi
echo ""

# Test 3: Check rate limiting
echo "🧪 Test 3: Kiểm tra Rate Limiting"
echo "-----------------------------------"
echo "Số requests 403 gần đây:"
pm2 logs udemy-dl-workers --lines 100 --nostream 2>/dev/null | grep -c "403 Forbidden" || echo "0"
echo ""

# Summary
echo "=================================="
echo "📊 Tóm Tắt"
echo "=================================="
if [ "$HTTP_CODE" = "200" ]; then
    echo "✅ Token: OK"
else
    echo "❌ Token: CẦN FIX"
fi

if [ -f "$COOKIE_FILE" ]; then
    if [ "$HTTP_CODE2" = "200" ]; then
        echo "✅ Cookie: OK"
    else
        echo "❌ Cookie: CẦN FIX"
    fi
else
    echo "⚠️  Cookie: File không tồn tại"
fi
echo ""

echo "💡 Khuyến nghị:"
if [ "$HTTP_CODE" != "200" ]; then
    echo "   1. Refresh Udemy token"
    echo "   2. Cập nhật UDEMY_TOKEN trong .env"
    echo "   3. Restart workers: pm2 restart udemy-dl-workers"
fi

if [ -f "$COOKIE_FILE" ] && [ "$HTTP_CODE2" != "200" ]; then
    echo "   1. Refresh cookie từ samsungu.udemy.com"
    echo "   2. Cập nhật cookies.txt"
    echo "   3. Restart workers: pm2 restart udemy-dl-workers"
fi

if [ "$HTTP_CODE" = "200" ] && [ "$HTTP_CODE2" = "200" ]; then
    echo "   ✅ Tất cả đều OK! Lỗi 403 có thể do rate limiting."
    echo "   → Giảm số workers hoặc thêm delay giữa requests"
fi
