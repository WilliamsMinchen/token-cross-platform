/**
 * User Model
 * Database schema and operations for users
 */

const { v4: uuidv4 } = require('uuid');

// KYC Levels
const KYC_LEVEL = {
  LEVEL_0: 0, // Unverified
  LEVEL_1: 1, // Email verified
  LEVEL_2: 2, // ID + Face recognition
  LEVEL_3: 3  // ID + Address + Video
};

// Account Status
const ACCOUNT_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  LOCKED: 'locked',
  PENDING_VERIFICATION: 'pending_verification'
};

class UserModel {
  constructor(db) {
    this.db = db;
    this.tableName = 'users';
  }

  /**
   * Create user table
   */
  async createTable() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS ${this.tableName} (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        kyc_level INTEGER DEFAULT 0,
        kyc_data JSONB,
        two_factor_enabled BOOLEAN DEFAULT FALSE,
        two_factor_secret VARCHAR(255),
        backup_codes TEXT[],
        account_status VARCHAR(50) DEFAULT 'pending_verification',
        login_attempts INTEGER DEFAULT 0,
        locked_until TIMESTAMP,
        last_login TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP
      )
    `);

    // Create indexes
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON ${this.tableName}(email);
      CREATE INDEX IF NOT EXISTS idx_users_status ON ${this.tableName}(account_status);
      CREATE INDEX IF NOT EXISTS idx_users_kyc ON ${this.tableName}(kyc_level);
    `);
  }

  /**
   * Create new user
   * @param {Object} userData - User data
   * @returns {Promise<Object>} - Created user
   */
  async create(userData) {
    const {
      email,
      passwordHash,
      phone,
      kycLevel = KYC_LEVEL.LEVEL_0
    } = userData;

    const userId = uuidv4();
    
    const result = await this.db.query(`
      INSERT INTO ${this.tableName} 
        (id, email, password_hash, phone, kyc_level, account_status)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, email, phone, kyc_level, account_status, created_at
    `, [userId, email, passwordHash, phone, kycLevel, ACCOUNT_STATUS.PENDING_VERIFICATION]);

    return result.rows[0];
  }

  /**
   * Find user by email
   */
  async findByEmail(email) {
    const result = await this.db.query(`
      SELECT * FROM ${this.tableName}
      WHERE email = $1 AND deleted_at IS NULL
    `, [email]);

    return result.rows[0] || null;
  }

  /**
   * Find user by ID
   */
  async findById(id) {
    const result = await this.db.query(`
      SELECT * FROM ${this.tableName}
      WHERE id = $1 AND deleted_at IS NULL
    `, [id]);

    return result.rows[0] || null;
  }

  /**
   * Update user
   */
  async update(id, updates) {
    const allowedFields = [
      'phone', 'kyc_level', 'kyc_data', 'two_factor_enabled',
      'two_factor_secret', 'backup_codes', 'account_status',
      'login_attempts', 'locked_until', 'last_login'
    ];

    const fields = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (fields.length === 0) {
      throw new Error('No valid fields to update');
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);
    
    const query = `
      UPDATE ${this.tableName}
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex} AND deleted_at IS NULL
      RETURNING id, email, updated_at
    `;

    const result = await this.db.query(query, values);
    return result.rows[0] || null;
  }

  /**
   * Increment login attempts
   */
  async incrementLoginAttempts(id) {
    return this.update(id, {
      login_attempts: this.db.query(`
        UPDATE ${this.tableName}
        SET login_attempts = login_attempts + 1
        WHERE id = $1
      `, [id])
    });
  }

  /**
   * Reset login attempts
   */
  async resetLoginAttempts(id) {
    return this.update(id, {
      login_attempts: 0,
      locked_until: null
    });
  }

  /**
   * Soft delete user
   */
  async delete(id) {
    await this.db.query(`
      UPDATE ${this.tableName}
      SET deleted_at = CURRENT_TIMESTAMP
      WHERE id = $1
    `, [id]);
  }

  /**
   * Check if account is locked
   */
  async isLocked(id) {
    const user = await this.findById(id);
    if (!user) return false;

    if (user.account_status === ACCOUNT_STATUS.LOCKED) {
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        return true;
      }
    }
    return false;
  }
}

module.exports = {
  UserModel,
  KYC_LEVEL,
  ACCOUNT_STATUS
};
