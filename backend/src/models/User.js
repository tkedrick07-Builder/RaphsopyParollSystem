/**
 * User Model for Rapsody Payroll System
 * Manages system users and authentication
 */

const bcrypt = require('bcryptjs');
const BaseModel = require('./BaseModel');

class User extends BaseModel {
  static get tableName() {
    return 'users';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['tenant_id', 'email', 'role', 'first_name', 'last_name'],
      properties: {
        ...BaseModel.jsonSchema.properties,
        tenant_id: { type: 'string', format: 'uuid' },
        email: { type: 'string', format: 'email', maxLength: 255 },
        password_hash: { type: 'string', maxLength: 255 },
        role: {
          type: 'string',
          enum: ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'],
        },
        first_name: { type: 'string', minLength: 2, maxLength: 100 },
        last_name: { type: 'string', minLength: 2, maxLength: 100 },
        phone_primary: { type: ['string', 'null'], maxLength: 20 },
        phone_secondary: { type: ['string', 'null'], maxLength: 20 },
        is_active: { type: 'boolean', default: true },
        failed_login_attempts: { type: 'integer', minimum: 0, default: 0 },
        locked_until: { type: ['string', 'null'], format: 'date-time' },
        last_login: { type: ['string', 'null'], format: 'date-time' },
        two_factor_enabled: { type: 'boolean', default: false },
        two_factor_secret: { type: ['string', 'null'], maxLength: 255 },
        avatar_url: { type: ['string', 'null'], maxLength: 500 },
      },
    };
  }

  static get relationMappings() {
    const Tenant = require('./Tenant');
    const Employee = require('./Employee');
    const Department = require('./Department');

    return {
      tenant: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Tenant,
        join: {
          from: 'users.tenant_id',
          to: 'tenants.id',
        },
      },

      employee: {
        relation: BaseModel.HasOneRelation,
        modelClass: Employee,
        join: {
          from: 'users.id',
          to: 'employees.user_id',
        },
      },

      managedDepartments: {
        relation: BaseModel.HasManyRelation,
        modelClass: Department,
        join: {
          from: 'users.id',
          to: 'departments.manager_id',
        },
      },
    };
  }

  /**
   * Custom modifiers for User queries
   */
  static get modifiers() {
    return {
      ...BaseModel.modifiers,

      byRole(query, role) {
        query.where('role', role);
      },

      activeUsers(query) {
        query.where('is_active', true);
      },

      byEmail(query, email) {
        query.where('email', email.toLowerCase());
      },

      notLocked(query) {
        query.where((builder) => {
          builder.whereNull('locked_until')
            .orWhere('locked_until', '<', new Date());
        });
      },

      withEmployee(query) {
        query.withGraphJoined('employee');
      },

      managers(query) {
        query.whereIn('role', ['admin', 'hr_manager', 'supervisor']);
      },
    };
  }

  /**
   * Before insert - hash password and normalize email
   */
  async $beforeInsert(context) {
    await super.$beforeInsert(context);

    if (this.email) {
      this.email = this.email.toLowerCase().trim();
    }
  }

  /**
   * Before update - normalize email
   */
  async $beforeUpdate(opt, context) {
    await super.$beforeUpdate(opt, context);

    if (this.email) {
      this.email = this.email.toLowerCase().trim();
    }
  }

  /**
   * Hash password
   */
  static async hashPassword(password) {
    const rounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    return bcrypt.hash(password, rounds);
  }

  /**
   * Set password (hashes it automatically)
   */
  async setPassword(password) {
    this.password_hash = await User.hashPassword(password);
  }

  /**
   * Verify password
   */
  async verifyPassword(password) {
    if (!this.password_hash) return false;
    return bcrypt.compare(password, this.password_hash);
  }

  /**
   * Get full name
   */
  get fullName() {
    return `${this.first_name} ${this.last_name}`.trim();
  }

  /**
   * Check if user is locked
   */
  get isLocked() {
    return !!(this.locked_until && new Date(this.locked_until) > new Date());
  }

  /**
   * Check if user can manage other users
   */
  get canManageUsers() {
    return ['admin', 'hr_manager'].includes(this.role);
  }

  /**
   * Check if user can manage payroll
   */
  get canManagePayroll() {
    return ['admin', 'hr_manager', 'payroll_officer'].includes(this.role);
  }

  /**
   * Check if user is a supervisor
   */
  get isSupervisor() {
    return ['admin', 'hr_manager', 'supervisor'].includes(this.role);
  }

  /**
   * Lock user account
   */
  async lockAccount(minutes = 30) {
    const lockedUntil = new Date(Date.now() + (minutes * 60 * 1000));
    const attempts = (this.failed_login_attempts || 0) + 1;
    await this.$query().patch({
      locked_until: lockedUntil.toISOString(),
      failed_login_attempts: attempts,
    });
    this.locked_until = lockedUntil.toISOString();
    // Reflect the increment locally in a deterministic way
    this.failed_login_attempts = attempts;
  }

  /**
   * Unlock user account
   */
  async unlockAccount() {
    await this.$query().patch({
      locked_until: null,
      failed_login_attempts: 0,
    });
    this.locked_until = null;
    this.failed_login_attempts = 0;
  }

  /**
   * Update last login timestamp
   */
  async updateLastLogin() {
    const now = new Date().toISOString();
    await this.$query().patch({
      last_login: now,
      failed_login_attempts: 0,
      locked_until: null,
    });
    this.last_login = now;
    this.failed_login_attempts = 0;
    this.locked_until = null;
  }

  /**
   * Increment failed login attempts
   */
  async incrementFailedAttempts() {
    const attempts = (this.failed_login_attempts || 0) + 1;
    const maxAttempts = 5;

    const updateData = { failed_login_attempts: attempts };

    // Lock account after max attempts
    if (attempts >= maxAttempts) {
      updateData.locked_until = new Date(Date.now() + (30 * 60 * 1000)).toISOString();
    }

    await this.$query().patch(updateData);
    Object.assign(this, updateData);

    return attempts;
  }

  /**
   * Enable 2FA
   */
  async enable2FA(secret) {
    await this.$query().patch({
      two_factor_enabled: true,
      two_factor_secret: secret,
    });
    this.two_factor_enabled = true;
    this.two_factor_secret = secret;
  }

  /**
   * Disable 2FA
   */
  async disable2FA() {
    await this.$query().patch({
      two_factor_enabled: false,
      two_factor_secret: null,
    });
    this.two_factor_enabled = false;
    this.two_factor_secret = null;
  }

  /**
   * Format JSON output - hide sensitive data
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Remove sensitive fields from JSON output
    delete json.password_hash;
    delete json.two_factor_secret;

    // Add computed fields
    json.full_name = this.fullName;
    json.is_locked = this.isLocked;
    json.can_manage_users = this.canManageUsers;
    json.can_manage_payroll = this.canManagePayroll;
    json.is_supervisor = this.isSupervisor;

    return json;
  }

  /**
   * Validation before save
   */
  $validate(json, opt) {
    const validated = super.$validate(json, opt);

    // Validate email format
    if (this.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email)) {
      throw BaseModel.createValidationError({
        type: 'InvalidEmail',
        message: 'Please provide a valid email address',
      });
    }

    // Validate role
    const validRoles = ['admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee'];
    if (this.role && !validRoles.includes(this.role)) {
      throw BaseModel.createValidationError({
        type: 'InvalidRole',
        message: `Role must be one of: ${validRoles.join(', ')}`,
      });
    }

    return validated;
  }
}

module.exports = User;
