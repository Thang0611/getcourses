/**
 * Simple Authentication Test Script
 * Tests JWT token generation and verification
 */

const jwt = require('jsonwebtoken');

// Test secret (should match NEXTAUTH_SECRET in .env files)
const TEST_SECRET = 'test-secret-for-authentication-min-32-chars-long';

console.log('🔐 Testing Authentication Flow...\n');

// 1. Test JWT Token Generation
console.log('1. Testing JWT Token Generation:');
const testPayload = {
  id: '1',
  email: 'admin@example.com',
  role: 'admin',
  iat: Math.floor(Date.now() / 1000),
};

const token = jwt.sign(testPayload, TEST_SECRET, { expiresIn: '24h' });
console.log('   ✅ Token generated:', token.substring(0, 50) + '...');
console.log('   ✅ Token length:', token.length, 'characters\n');

// 2. Test JWT Token Verification
console.log('2. Testing JWT Token Verification:');
try {
  const decoded = jwt.verify(token, TEST_SECRET);
  console.log('   ✅ Token verified successfully');
  console.log('   ✅ Decoded payload:', {
    id: decoded.id,
    email: decoded.email,
    role: decoded.role,
  });
} catch (error) {
  console.log('   ❌ Token verification failed:', error.message);
}

// 3. Test Invalid Token
console.log('\n3. Testing Invalid Token Rejection:');
try {
  const invalidToken = 'invalid.token.here';
  jwt.verify(invalidToken, TEST_SECRET);
  console.log('   ❌ Should have rejected invalid token');
} catch (error) {
  console.log('   ✅ Invalid token rejected:', error.name);
}

// 4. Test Wrong Secret
console.log('\n4. Testing Wrong Secret Rejection:');
try {
  const wrongSecret = 'wrong-secret';
  jwt.verify(token, wrongSecret);
  console.log('   ❌ Should have rejected token with wrong secret');
} catch (error) {
  console.log('   ✅ Token with wrong secret rejected:', error.name);
}

// 5. Test Expired Token (simulate)
console.log('\n5. Testing Expired Token:');
const expiredPayload = {
  ...testPayload,
  exp: Math.floor(Date.now() / 1000) - 3600, // Expired 1 hour ago
};
const expiredToken = jwt.sign(expiredPayload, TEST_SECRET);
try {
  jwt.verify(expiredToken, TEST_SECRET);
  console.log('   ❌ Should have rejected expired token');
} catch (error) {
  if (error.name === 'TokenExpiredError') {
    console.log('   ✅ Expired token rejected:', error.name);
  } else {
    console.log('   ⚠️  Unexpected error:', error.name);
  }
}

console.log('\n✅ All authentication tests completed!\n');
console.log('📝 Next Steps:');
console.log('   1. Set NEXTAUTH_SECRET in clone-app/.env.local');
console.log('   2. Set NEXTAUTH_SECRET in server/.env');
console.log('   3. Set ADMIN_EMAIL and ADMIN_PASSWORD in clone-app/.env.local');
console.log('   4. Start Next.js: cd clone-app && npm run dev');
console.log('   5. Start Express: cd server && npm run dev');
console.log('   6. Test login at: http://localhost:4000/admin/login\n');
