# Security Documentation - Token Cross-Border Trading Platform

## Security Overview

This document outlines the security measures implemented in the TokenCross platform to protect user funds, data, and system integrity.

## 1. API Security

### 1.1 API Key Management

**Encryption:**
- All API keys are encrypted using AES-256-GCM
- Keys are encrypted before storage in database
- Encryption keys managed via KMS (Key Management Service)
- Key rotation every 90 days

**Storage:**
```
Plaintext API Key → AES-256-GCM → Encrypted Blob → Database
```

### 1.2 Request Signing

**Algorithm:** HMAC-SHA256

**Signature Components:**
```
Signature = HMAC-SHA256(
  secret_key,
  method + "\n" + path + "\n" + body + "\n" + timestamp
)
```

**Headers:**
- `X-API-Key`: API key identifier
- `X-API-Signature`: Request signature
- `X-API-Timestamp`: Unix timestamp (ms)

**Anti-Replay Protection:**
- Timestamp validation (5-minute window)
- Each timestamp can only be used once
- Server rejects requests with old timestamps

### 1.3 Rate Limiting

**Algorithm:** Sliding Window

**Limits:**
- Default: 100 requests per minute
- Per user/IP/API key
- Configurable per endpoint

**Response Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 45
```

**Exceeded Limit Response:**
```json
{
  "error": "Too many requests",
  "message": "Rate limit exceeded. Try again in 45 seconds",
  "retryAfter": 45
}
```

## 2. Authentication Security

### 2.1 Password Security

**Hashing:** bcrypt with salt rounds = 12

**Requirements:**
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character
- Maximum 128 characters

**Account Lockout:**
- 5 failed attempts → 15-minute lockout
- Progressive lockout for repeated failures

### 2.2 JWT Tokens

**Access Token:**
- Expiration: 24 hours
- Contains: userId, email, kycLevel, jti
- Signed with HS256

**Refresh Token:**
- Expiration: 7 days
- Used to obtain new access tokens
- Stored securely, can be revoked

**Token Structure:**
```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "kycLevel": 2,
  "jti": "unique-token-id",
  "type": "access",
  "iat": 1234567890,
  "exp": 1234654290
}
```

### 2.3 Two-Factor Authentication

**Method:** TOTP (Time-based One-Time Password)

**Configuration:**
- Algorithm: SHA1
- Digits: 6
- Period: 30 seconds
- Issuer: TokenCross

**Backup Codes:**
- 10 single-use codes
- Stored encrypted in database
- Can regenerate (invalidates old codes)

**Setup Flow:**
1. User requests 2FA setup
2. Server generates secret
3. Server returns QR code
4. User scans with authenticator app
5. User verifies with first code
6. 2FA activated

## 3. Fund Security

### 3.1 Wallet Architecture

**Hot Wallet (5%):**
- Online, connected to trading system
- Used for daily operations
- Multi-signature (3/5)
- Automatic replenishment from cold wallet

**Cold Wallet (95%):**
- Offline storage
- Hardware wallets / Paper wallets
- Geographically distributed
- Requires manual intervention

### 3.2 Withdrawal Process

**Tier 1: < 1,000 USDT**
- Automated risk check
- Instant processing
- 2FA required

**Tier 2: 1,000 - 10,000 USDT**
- Automated risk check
- Manual review (15 min)
- 2FA required
- Email confirmation

**Tier 3: > 10,000 USDT**
- Three-level approval
- Risk team review
- Management approval
- 24-hour cooling period

### 3.3 Transaction Monitoring

**Real-time Checks:**
- Withdrawal limits
- Address blacklist
- Unusual patterns
- Velocity checks

**AML Rules:**
- Large transactions (>$10,000)
- Structuring detection
- High-frequency trading
- Sanctions list screening

## 4. Data Security

### 4.1 Encryption

**Data in Transit:**
- TLS 1.3 for all connections
- HSTS enabled
- Certificate pinning (mobile)

**Data at Rest:**
- AES-256 encryption
- Database encryption
- Field-level encryption for sensitive data

**Encrypted Fields:**
- API keys
- Bank account numbers
- Identity documents
- Phone numbers

### 4.2 Database Security

**Access Control:**
- Role-based access
- Least privilege principle
- Audit logging enabled

**Backup:**
- Real-time replication
- Daily full backups
- Encrypted backups
- Off-site storage

### 4.3 Audit Logging

**Logged Events:**
- All authentication attempts
- Fund movements
- API key usage
- Admin actions
- Configuration changes

**Log Protection:**
- Write-once storage
- 5-year retention
- Tamper-evident
- Regular audits

## 5. Infrastructure Security

### 5.1 Network Security

**Firewall Rules:**
- Whitelist only required ports
- No direct database access from internet
- VPC isolation

**DDoS Protection:**
- Rate limiting at edge
- Traffic analysis
- Automatic scaling

### 5.2 Application Security

**Security Headers:**
```
Strict-Transport-Security: max-age=31536000
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Content-Security-Policy: default-src 'self'
```

**Input Validation:**
- Schema validation (Joi)
- SQL injection prevention (parameterized queries)
- XSS prevention (output encoding)

### 5.3 Dependency Management

**Practices:**
- Regular security audits
- Automated vulnerability scanning
- Pin dependency versions
- Review security advisories

## 6. Compliance

### 6.1 KYC Levels

**Level 1 (Email):**
- Email verification
- Limit: $1,000/day

**Level 2 (ID + Face):**
- Government ID upload
- Facial recognition
- Limit: $50,000/day

**Level 3 (Full KYC):**
- ID + Address proof
- Video verification
- Unlimited

### 6.2 AML Program

**Components:**
- Customer due diligence
- Transaction monitoring
- Suspicious activity reporting
- Sanctions screening
- Record keeping (5 years)

**Red Flags:**
- Structuring transactions
- Rapid in/out flows
- High-risk jurisdictions
- Unusual trading patterns

### 6.3 Regulatory Requirements

**Target Markets:**
- USA: FinCEN MSB registration
- EU: MiCA compliance
- Singapore: MAS MPI license

**Reporting:**
- Large transaction reports
- Suspicious activity reports
- Tax reporting (1099, etc.)

## 7. Incident Response

### 7.1 Security Incidents

**Classification:**
- P0: Critical (fund loss, data breach)
- P1: High (service disruption)
- P2: Medium (limited impact)
- P3: Low (minimal impact)

**Response Process:**
1. Detection
2. Triage
3. Containment
4. Eradication
5. Recovery
6. Lessons learned

### 7.2 Breach Notification

**Timeline:**
- Internal: Immediate
- Affected users: 72 hours
- Regulators: As required by law

## 8. Security Testing

### 8.1 Regular Assessments

- **Quarterly**: Penetration testing
- **Monthly**: Vulnerability scanning
- **Weekly**: Dependency audits
- **Daily**: Log review

### 8.2 Bug Bounty Program

- Public bug bounty program
- Responsible disclosure policy
- Rewards for valid reports

## 9. Security Best Practices for Users

1. Enable 2FA immediately
2. Use strong, unique passwords
3. Never share API keys
4. Verify withdrawal addresses
5. Monitor account activity
6. Report suspicious activity

---

**Security Contact**: security@tokencross.com  
**Last Updated**: 2026-03-15  
**Version**: 1.0.0
