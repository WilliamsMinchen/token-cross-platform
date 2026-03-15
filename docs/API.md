# API Documentation - Token Cross-Border Trading Platform

## Base URL

```
Development: http://localhost:3000/api/v1
Production: https://api.tokencross.com/api/v1
```

## Authentication

Most endpoints require authentication using JWT tokens.

**Header:**
```
Authorization: Bearer <access_token>
```

## Error Response Format

```json
{
  "error": "Error Type",
  "message": "Human-readable error message"
}
```

---

## Public Endpoints

### Health Check

```http
GET /health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-03-15T12:00:00.000Z",
  "version": "1.0.0"
}
```

---

### Register User

```http
POST /auth/register
```

**Request:**
```json
{
  "email": "user@example.com",
  "password": "StrongPass123!",
  "phone": "+1234567890"
}
```

**Response (201):**
```json
{
  "message": "User registered successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "kycLevel": 0
  },
  "tokens": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

---

### Login

```http
POST /auth/login
```

**Request:**
```json
{
  "email": "user@example.com",
  "password": "StrongPass123!",
  "totpCode": "123456"
}
```

**Response (200):**
```json
{
  "message": "Login successful",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "kycLevel": 2,
    "twoFactorEnabled": true
  },
  "tokens": {
    "accessToken": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

**Response if 2FA Required (401):**
```json
{
  "error": "Unauthorized",
  "message": "2FA code required",
  "requires2FA": true
}
```

---

### Refresh Token

```http
POST /auth/refresh
```

**Request:**
```json
{
  "refreshToken": "eyJhbGc..."
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGc...",
  "expiresIn": "24h"
}
```

---

### Get Market Ticker

```http
GET /market/ticker/:symbol
```

**Example:**
```http
GET /market/ticker/BTCUSDT
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bestExchange": "binance",
    "bestPrice": 45123.50,
    "allPrices": [
      {
        "exchange": "binance",
        "price": 45123.50,
        "data": {
          "symbol": "BTCUSDT",
          "bid": 45123.00,
          "ask": 45123.50,
          "last": 45123.25,
          "volume": 1234.56,
          "high24h": 46000.00,
          "low24h": 44500.00,
          "change24h": 1.25
        }
      }
    ]
  }
}
```

---

### Get Order Book

```http
GET /market/orderbook/:symbol
```

**Example:**
```http
GET /market/orderbook/BTCUSDT
```

**Response:**
```json
{
  "success": true,
  "data": {
    "symbol": "BTCUSDT",
    "bids": [
      {
        "price": 45123.00,
        "quantity": 1.5,
        "exchanges": ["binance"]
      }
    ],
    "asks": [
      {
        "price": 45123.50,
        "quantity": 2.0,
        "exchanges": ["binance"]
      }
    ],
    "exchanges": ["binance"]
  }
}
```

---

## Protected Endpoints (Require Authentication)

### Enable 2FA

```http
POST /auth/2fa/enable
Authorization: Bearer <token>
```

**Response:**
```json
{
  "message": "2FA setup initiated",
  "secret": "JBSWY3DPEHPK3PXP",
  "qrCode": "data:image/png;base64,...",
  "backupCodes": ["ABCD-1234", "EFGH-5678"],
  "instructions": "Scan the QR code with your authenticator app and verify with a code"
}
```

---

### Verify 2FA

```http
POST /auth/2fa/verify
Authorization: Bearer <token>
Content-Type: application/json

{
  "totpCode": "123456"
}
```

**Response:**
```json
{
  "message": "2FA enabled successfully",
  "twoFactorEnabled": true
}
```

---

### Get User Profile

```http
GET /user/profile
Authorization: Bearer <token>
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "kycLevel": 2,
    "twoFactorEnabled": true
  }
}
```

---

### Place Order

```http
POST /trade/order
Authorization: Bearer <token>
Content-Type: application/json

{
  "symbol": "BTCUSDT",
  "side": "buy",
  "type": "limit",
  "amount": 0.1,
  "price": 45000
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "orderId": "12345",
    "symbol": "BTCUSDT",
    "side": "buy",
    "type": "limit",
    "amount": 0.1,
    "price": 45000,
    "status": "NEW",
    "createdAt": 1234567890
  }
}
```

---

### Get Balance

```http
GET /trade/balance
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "binance": [
      {
        "asset": "USDT",
        "free": 10000.00,
        "locked": 500.00,
        "total": 10500.00
      },
      {
        "asset": "BTC",
        "free": 0.5,
        "locked": 0.1,
        "total": 0.6
      }
    ]
  }
}
```

---

## Rate Limiting

**Default Limits:**
- 100 requests per minute per user/IP

**Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 45
```

**429 Response:**
```json
{
  "error": "Too many requests",
  "message": "Rate limit exceeded. Try again in 45 seconds",
  "retryAfter": 45
}
```

---

## Error Codes

| Code | Meaning |
|------|---------|
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Missing/invalid token |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found |
| 409 | Conflict - Resource already exists |
| 423 | Locked - Account temporarily locked |
| 429 | Too Many Requests - Rate limit exceeded |
| 500 | Internal Server Error |

---

**Last Updated**: 2026-03-15  
**Version**: 1.0.0
