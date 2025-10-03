/**
 * Tenant Model for Rapsody Payroll System
 * Manages tenant/company information and settings
 */

const BaseModel = require('./BaseModel');

class Tenant extends BaseModel {
  static get tableName() {
    return 'tenants';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['name', 'email'],
      properties: {
        ...BaseModel.jsonSchema.properties,
        name: { type: 'string', minLength: 2, maxLength: 100 },
        slug: {
          type: ['string', 'null'], minLength: 3, maxLength: 50, pattern: '^[a-z0-9_-]+$',
        },
        email: { type: 'string', format: 'email', maxLength: 255 },
        phone: { type: ['string', 'null'], maxLength: 20 },
        address: { type: ['string', 'null'] },
        city: { type: ['string', 'null'], maxLength: 100 },
        country: { type: 'string', maxLength: 100, default: 'Zambia' },
        tax_number: { type: ['string', 'null'], maxLength: 50 },
        logo_url: { type: ['string', 'null'], maxLength: 500 },
        status: { type: 'string', enum: ['active', 'inactive', 'suspended'], default: 'active' },
        license_limit: { type: 'integer', minimum: 1, default: 50 },
        current_users: { type: 'integer', minimum: 0, default: 0 },
        settings: { type: 'object', default: {} },
      },
    };
  }

  static get relationMappings() {
    const User = require('./User');
    const Department = require('./Department');
    const Employee = require('./Employee');

    return {
      users: {
        relation: BaseModel.HasManyRelation,
        modelClass: User,
        join: {
          from: 'tenants.id',
          to: 'users.tenant_id',
        },
      },

      departments: {
        relation: BaseModel.HasManyRelation,
        modelClass: Department,
        join: {
          from: 'tenants.id',
          to: 'departments.tenant_id',
        },
      },

      employees: {
        relation: BaseModel.HasManyRelation,
        modelClass: Employee,
        join: {
          from: 'tenants.id',
          to: 'employees.tenant_id',
        },
      },
    };
  }

  /**
   * Custom modifiers for Tenant queries
   */
  static get modifiers() {
    return {
      ...BaseModel.modifiers,

      bySlug(query, slug) {
        query.where('slug', slug);
      },

      activeOnly(query) {
        query.where('status', 'active');
      },

      withinLicenseLimit(query) {
        query.whereRaw('current_users < license_limit');
      },
    };
  }

  /**
   * Before insert - generate slug if not provided
   */
  $beforeInsert(context) {
    super.$beforeInsert(context);

    if (!this.slug && this.name) {
      this.slug = this.generateSlug(this.name);
    }
  }

  /**
   * Generate URL-friendly slug from name
   */
  generateSlug(name) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with dashes
      .replace(/-+/g, '-') // Replace multiple dashes with single dash
      .trim('-'); // Remove leading/trailing dashes
  }

  /**
   * Check if tenant is within license limits
   */
  isWithinLicenseLimit() {
    return this.current_users < this.license_limit;
  }

  /**
   * Get license usage percentage
   */
  getLicenseUsagePercent() {
    return Math.round((this.current_users / this.license_limit) * 100);
  }

  /**
   * Update user count
   */
  async updateUserCount() {
    const User = require('./User');
    const count = await User.query()
      .where('tenant_id', this.id)
      .where('is_active', true)
      .whereNull('deleted_at')
      .resultSize();

    await this.$query().patch({ current_users: count });
    this.current_users = count;

    return count;
  }

  /**
   * Get tenant settings with defaults
   */
  getSetting(key, defaultValue = null) {
    return this.settings && this.settings[key] !== undefined
      ? this.settings[key]
      : defaultValue;
  }

  /**
   * Update a specific setting
   */
  async updateSetting(key, value) {
    const newSettings = { ...this.settings, [key]: value };
    await this.$query().patch({ settings: newSettings });
    this.settings = newSettings;
  }

  /**
   * Format JSON output - hide sensitive data
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Remove sensitive settings from public output
    if (json.settings && json.settings.api_keys) {
      json.settings = { ...json.settings };
      delete json.settings.api_keys;
    }

    return json;
  }

  /**
   * Validation before save
   */
  $validate(json, opt) {
    const validated = super.$validate(json, opt);

    // Ensure slug is unique (this should also be enforced at database level)
    if (this.slug && !/^[a-z0-9_-]+$/.test(this.slug)) {
      throw BaseModel.createValidationError({
        type: 'InvalidSlug',
        message: 'Slug can only contain lowercase letters, numbers, underscores, and dashes',
      });
    }

    return validated;
  }
}

module.exports = Tenant;
