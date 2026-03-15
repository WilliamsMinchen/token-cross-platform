# Technical Architecture - Token Cross-Border Trading Platform

## System Overview

The TokenCross platform is designed for high concurrency, low latency, and high availability trading services.

### Architecture Goals
- **High Concurrency**: Support 1000+ TPS
- **Low Latency**: <100ms trading latency
- **High Availability**: 99.9% uptime
- **Security**: Industry-standard fund and data protection

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client Layer                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                  │
│  │   Web    │  │  Mobile  │  │   API    │                  │
│  │  Client  │  │   App    │  │ Clients  │                  │
│  └──────────┘  └──────────┘  └──────────┘                  │
└─────────────────────┬───────────────────────────────────────┘
                      │ HTTPS/TLS 1.3
┌─────────────────────▼───────────────────────────────────────┐
│                      API Gateway                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  • Authentication (JWT + 2FA)                        │   │
│  │  • Rate Limiting (Sliding Window)                    │   │
│  │  • Request Signing (HMAC-SHA256)                     │   │
│  │  • Routing & Load Balancing                          │   │
│  │  • Request/Response Logging                          │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────┬───────────────────────────────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
┌───────▼──────┐ ┌───▼────────┐ ┌──▼──────────┐
│ User Service │ │ Trading    │ │  Price      │
│              │ │ Service    │ │  Service    │
│ • Register   │ │ • Orders   │ │ • Aggregate │
│ • Login      │ │ • Matching │ │ • Calculate │
│ • KYC        │ │ • Routing  │ │ • Push      │
│ • 2FA        │ │ • Risk     │ │ • Monitor   │
└──────┬───────┘ └────┬───────┘ └──┬──────────┘
       │              │             │
       └──────────────┼─────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
┌───────▼──────┐ ┌───▼────────┐ ┌──▼──────────┐
│  PostgreSQL  │ │   Redis    │ │   Kafka     │
│              │ │            │ │             │
│ • Users      │ │ • Sessions │ │ • Orders    │
│ • KYC Data   │ │ • Cache    │ │ • Trades    │
│ • Orders     │ │ • Rate Lim │ │ • Events    │
│ • Audit Logs │ │ • Pub/Sub  │ │ • Async     │
└──────────────┘ └────────────┘ └─────────────┘
                      │
        ┌─────────────┼─────────────┐
        │             │             │
┌───────▼──────┐ ┌───▼────────┐ ┌──▼──────────┐
│   Binance    │ │    OKX     │ │   Huobi     │
│     API      │ │    API     │ │    API      │
└──────────────┘ └────────────┘ └─────────────┘
```

## Core Modules

### 1. API Gateway Layer

**Responsibilities:**
- Authentication & Authorization
- Rate Limiting & Throttling
- Request Validation
- Response Formatting
- Logging & Monitoring

**Technologies:**
- Express.js
- Helmet (security headers)
- CORS
- Winston (logging)

### 2. Authentication Service

**Features:**
- JWT-based authentication
- Refresh token mechanism
- TOTP 2FA support
- Password hashing (bcrypt)
- Account lockout protection

**Security:**
- AES-256 encryption for sensitive data
- HMAC-SHA256 request signing
- Timestamp validation (anti-replay)
- Login attempt tracking

### 3. Trading Service

**Components:**
- Order Management
- Trading Routing
- Risk Control
- Position Management

**Flow:**
```
Client Order → Validation → Risk Check → Exchange Selection → Execution → Confirmation
```

### 4. Price Service

**Functions:**
- Multi-exchange price aggregation
- Real-time price updates
- Abnormal price detection
- Price history storage

**Algorithm:**
```javascript
Best Price = min(ask_prices) for buy
Best Price = max(bid_prices) for sell
```

### 5. Exchange Integration

**Supported Exchanges:**
- Binance (implemented)
- OKX (planned)
- Huobi (planned)

**Features:**
- Unified API interface
- Automatic failover
- Rate limit handling
- Error recovery

## Data Architecture

### Database Schema (PostgreSQL)

#### Users Table
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  kyc_level INTEGER DEFAULT 0,
  two_factor_enabled BOOLEAN DEFAULT FALSE,
  account_status VARCHAR(50),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

#### Orders Table
```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  symbol VARCHAR(50) NOT NULL,
  side VARCHAR(10) NOT NULL,
  type VARCHAR(20) NOT NULL,
  amount DECIMAL NOT NULL,
  price DECIMAL,
  status VARCHAR(20),
  exchange VARCHAR(50),
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### Cache Strategy (Redis)

**Cached Data:**
- User sessions
- API rate limits
- Price data (TTL: 5s)
- Order book snapshots (TTL: 1s)

### Message Queue (Kafka)

**Topics:**
- `orders` - Order events
- `trades` - Trade executions
- `audit` - Audit logs

## Security Architecture

### Defense in Depth

```
┌─────────────────────────────────────────┐
│           Network Security               │
│  • TLS 1.3                              │
│  • Firewall                             │
│  • DDoS Protection                      │
└─────────────────────────────────────────┘
              ▼
┌─────────────────────────────────────────┐
│           Application Security           │
│  • Input Validation                     │
│  • Rate Limiting                        │
│  • Request Signing                      │
└─────────────────────────────────────────┘
              ▼
┌─────────────────────────────────────────┐
│           Data Security                  │
│  • Encryption at Rest (AES-256)         │
│  • Encryption in Transit (TLS)          │
│  • Field-level Encryption               │
└─────────────────────────────────────────┘
              ▼
┌─────────────────────────────────────────┐
│           Access Control                 │
│  • JWT Authentication                   │
│  • 2FA                                  │
│  • Role-based Access                    │
└─────────────────────────────────────────┘
```

### Fund Security

**Hot/Cold Wallet Separation:**
- Hot Wallet: 5% (daily operations)
- Cold Wallet: 95% (long-term storage)

**Multi-signature:**
- Requires 3/5 signatures for large withdrawals
- Geographic distribution of signers

## Deployment Architecture

### Production Environment

```
┌─────────────────────────────────────────────────────┐
│                  Load Balancer                       │
│              (AWS ALB / Nginx)                       │
└─────────────────┬───────────────────────────────────┘
                  │
    ┌─────────────┼─────────────┐
    │             │             │
┌───▼───┐    ┌───▼───┐    ┌───▼───┐
│ App 1 │    │ App 2 │    │ App 3 │
│       │    │       │    │       │
└───┬───┘    └───┬───┘    └───┬───┘
    │            │            │
    └────────────┼────────────┘
                 │
    ┌────────────┼────────────┐
    │            │            │
┌───▼───┐  ┌────▼────┐  ┌───▼───┐
│  RDS  │  │ Elastic │  │  MSK  │
│ (PG)  │  │  Cache  │  │(Kafka)│
└───────┘  └─────────┘  └───────┘
```

### High Availability

- **Multi-AZ deployment**
- **Auto-scaling groups**
- **Database read replicas**
- **Redis Cluster**
- **Kafka Cluster**

## Monitoring & Observability

### Metrics Collected

- API latency (p50, p95, p99)
- Request rate
- Error rate
- Exchange connectivity
- Order execution time
- System resources (CPU, Memory, Disk)

### Alerting

- Service downtime
- High error rate (>1%)
- High latency (>500ms)
- Exchange API failures
- Unusual trading patterns

## Performance Optimization

### Caching Strategy

1. **L1 Cache**: In-memory (Node.js)
2. **L2 Cache**: Redis (shared)
3. **L3 Cache**: Database query cache

### Database Optimization

- Connection pooling
- Query optimization
- Index strategies
- Read replicas for queries

### Exchange Integration

- Connection pooling per exchange
- Request batching
- WebSocket for real-time data
- Circuit breaker pattern

## Disaster Recovery

### Backup Strategy

- **Real-time**: Database replication
- **Daily**: Full backups (30-day retention)
- **Weekly**: Off-site backups

### Recovery Objectives

- **RTO (Recovery Time Objective)**: < 4 hours
- **RPO (Recovery Point Objective)**: < 15 minutes

### Failover Plan

1. Detect failure (health checks)
2. Redirect traffic (load balancer)
3. Activate standby systems
4. Restore from backup if needed
5. Post-incident review

---

**Last Updated**: 2026-03-15  
**Version**: 1.0.0
