# 🔍 Mock Data Investigation Report

## 🎯 Issue Summary

**Problem**: Admin Dashboard displays fake data that doesn't exist in the database:
- Order Code: `DH123456`
- Customer: `customer@example.com`
- Stats: Total 127, Processing 15, Completed 98, Failed 6

**Root Cause**: Next.js API routes are returning hardcoded mock data instead of calling the real backend API.

---

## 📍 Exact Locations Found

### 1. **Mock Orders Data**
**File**: `/root/project/clone-app/app/api/admin/orders/route.ts`  
**Lines**: 13-73

**Code:**
```typescript
const mockOrders = [
  {
    id: 1,
    order_code: 'DH123456',  // ← FAKE DATA
    user_email: 'customer@example.com',  // ← FAKE DATA
    total_amount: 300000,
    order_status: 'processing',
    // ... more fake data
  }
];
```

**Why it's being used:**
- Line 90-99: Returns `mockOrders` instead of fetching from backend
- Line 75-88: Contains commented-out TODO for real database query
- The API route is called by `useAdminOrders` hook at line 28: `fetch('/api/admin/orders?status=${status}')`

---

### 2. **Mock Stats Data**
**File**: `/root/project/clone-app/app/api/admin/stats/route.ts`  
**Lines**: 7-29

**Code:**
```typescript
const mockStats = {
  orders: {
    total: 127,      // ← FAKE DATA
    pending: 8,
    processing: 15,  // ← FAKE DATA
    completed: 98,   // ← FAKE DATA
    failed: 6        // ← FAKE DATA
  },
  // ... more fake stats
};
```

**Why it's being used:**
- Line 65-68: Returns `mockStats` instead of fetching from backend
- Line 31-63: Contains commented-out TODO for real database queries

---

## ✅ Real Backend API Endpoints (Available)

The backend **DOES** have real API endpoints that query the database:

### 1. **Orders Endpoint**
**Backend Route**: `GET /api/admin/orders/paid`  
**Controller**: `server/src/controllers/admin.controller.js` (lines 20-121)  
**Function**: `getPaidOrders()`  
**Database Query**: Uses Sequelize to query `Order` and `DownloadTask` tables

### 2. **Stats Endpoint**
**Backend Route**: `GET /api/admin/stats`  
**Controller**: `server/src/controllers/admin.controller.js` (lines 220-296)  
**Function**: `getDashboardStats()`  
**Database Query**: Uses Sequelize to count orders and tasks from database

---

## 🔧 Solution: Update Next.js API Routes to Proxy to Backend

The Next.js API routes should **proxy requests** to the real backend API instead of returning mock data.

**Backend API URL**: `https://api.khoahocgiare.info` (from `.env.production`)

---

## 📝 Files to Fix

1. ✅ `/root/project/clone-app/app/api/admin/orders/route.ts` - Replace mock data with backend API call
2. ✅ `/root/project/clone-app/app/api/admin/stats/route.ts` - Replace mock data with backend API call

---

## 🚀 Implementation

See the fixed code in the next section.
