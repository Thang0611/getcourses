#!/bin/bash

# Test Authentication Flow Script

echo "🧪 Testing Authentication Flow..."
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Next.js server is running
echo "1. Checking Next.js server..."
if curl -s http://localhost:4000 > /dev/null; then
    echo -e "${GREEN}✅ Next.js server is running${NC}"
else
    echo -e "${RED}❌ Next.js server is not running${NC}"
    echo "   Start it with: cd clone-app && npm run dev"
    exit 1
fi

# Check environment variables
echo ""
echo "2. Checking environment variables..."
if [ -f "clone-app/.env.local" ]; then
    if grep -q "NEXTAUTH_SECRET" clone-app/.env.local && grep -q "ADMIN_EMAIL" clone-app/.env.local; then
        echo -e "${GREEN}✅ Environment variables found${NC}"
    else
        echo -e "${YELLOW}⚠️  Environment variables may be incomplete${NC}"
    fi
else
    echo -e "${RED}❌ .env.local file not found${NC}"
    exit 1
fi

# Test /admin redirect
echo ""
echo "3. Testing /admin redirect (should redirect to /admin/login)..."
REDIRECT=$(curl -s -I http://localhost:4000/admin 2>&1 | grep -i "location" | head -1)
if echo "$REDIRECT" | grep -q "admin/login"; then
    echo -e "${GREEN}✅ Redirect working: $REDIRECT${NC}"
else
    echo -e "${YELLOW}⚠️  Redirect check: $REDIRECT${NC}"
fi

# Test /admin/login page
echo ""
echo "4. Testing /admin/login page..."
LOGIN_PAGE=$(curl -s http://localhost:4000/admin/login 2>&1 | grep -i "đăng nhập\|login" | head -1)
if [ -n "$LOGIN_PAGE" ]; then
    echo -e "${GREEN}✅ Login page accessible${NC}"
else
    echo -e "${RED}❌ Login page not found or error${NC}"
    STATUS=$(curl -s -I http://localhost:4000/admin/login 2>&1 | head -1)
    echo "   Status: $STATUS"
fi

# Test NextAuth API
echo ""
echo "5. Testing NextAuth API..."
AUTH_PROVIDERS=$(curl -s http://localhost:4000/api/auth/providers 2>&1 | head -1)
if echo "$AUTH_PROVIDERS" | grep -q "Credentials\|credentials"; then
    echo -e "${GREEN}✅ NextAuth API working${NC}"
else
    echo -e "${YELLOW}⚠️  NextAuth API check: $AUTH_PROVIDERS${NC}"
fi

# Test Express server (if running)
echo ""
echo "6. Testing Express server..."
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Express server is running${NC}"
    
    # Test protected route (should fail without token)
    PROTECTED=$(curl -s -I http://localhost:3000/api/admin/dashboard/stats 2>&1 | head -1)
    if echo "$PROTECTED" | grep -q "401\|Unauthorized"; then
        echo -e "${GREEN}✅ Express middleware protecting routes correctly${NC}"
    else
        echo -e "${YELLOW}⚠️  Express route protection check: $PROTECTED${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  Express server is not running${NC}"
    echo "   Start it with: cd server && npm run dev"
fi

echo ""
echo "✅ Test completed!"
echo ""
echo "📝 Next steps:"
echo "   1. Open browser: http://localhost:4000/admin"
echo "   2. Should redirect to: http://localhost:4000/admin/login"
echo "   3. Enter credentials from .env.local"
echo "   4. After login, should redirect to: http://localhost:4000/admin"
echo ""
