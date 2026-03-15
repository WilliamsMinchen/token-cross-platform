# Token Cross-Border Trading Platform

## 📋 Project Overview

**TokenCross** is a cross-border token trading platform that connects domestic token issuers with international investors.

### Core Features
- 🔗 Connect domestic token issuers with international investors
- 💰 Provide liquidity and price discovery
- 🛡️ Ensure trading security and compliance
- ⚡ Automated trading execution

## 🏗 Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed architecture documentation.

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18.0.0
- PostgreSQL >= 14
- Redis >= 6
- Kafka >= 3.0

### Installation

```bash
cd /usr/local/mcagent/shared/artifacts/code/token-cross-platform
npm install
cp .env.example .env
# Edit .env with your configuration
npm run migrate
npm run dev
```

### Running Tests

```bash
npm test
npm run test:unit
npm run test:integration
npm run test:coverage
```

## 📁 Project Structure

```
token-cross-platform/
├── src/
│   ├── api/           # API routes and controllers
│   ├── auth/          # Authentication and authorization
│   ├── security/      # Security modules
│   ├── exchange/      # Exchange integrations
│   ├── models/        # Database models
│   ├── utils/         # Utility functions
│   ├── config/        # Configuration files
│   └── index.js       # Application entry point
├── tests/
│   ├── unit/          # Unit tests
│   └── integration/   # Integration tests
├── docs/              # Documentation
├── scripts/           # Utility scripts
├── package.json
├── .env.example
└── README.md
```

## 🔐 Security Features

- AES-256 encryption for API keys
- HMAC-SHA256 request signing
- Rate limiting with sliding window
- JWT authentication with 2FA
- KYC/AML compliance
- Audit logging

## 📊 Performance Targets

- **Throughput**: 1000+ TPS
- **Latency**: <100ms
- **Availability**: 99.9%

## 📄 License

MIT License

---

**Last Updated**: 2026-03-15  
**Version**: 1.0.0
