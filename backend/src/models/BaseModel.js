/**
 * Base Model for Rapsody Payroll System
 * Provides common functionality and setup for all models
 */

const { Model } = require('objection');
const { v4: uuidv4 } = require('uuid');

class BaseModel extends Model {
  /**
   * Called before inserting a new record
   */
  $beforeInsert() {
    if (!this.id) {
      this.id = uuidv4();
    }

    const now = new Date().toISOString();
    this.created_at = now;
    this.updated_at = now;
  }

  /**
   * Called before updating a record
   */
  $beforeUpdate() {
    this.updated_at = new Date().toISOString();
  }

  /**
   * Default JSON schema for all models
   */
  static get jsonSchema() {
    return {
      type: 'object',
      required: [],
      properties: {
        id: { type: 'string', format: 'uuid' },
        created_at: { type: 'string', format: 'date-time' },
        updated_at: { type: 'string', format: 'date-time' },
        deleted_at: { type: ['string', 'null'], format: 'date-time' },
      },
    };
  }

  /**
   * Common query methods
   */
  static get modifiers() {
    return {
      // Only return non-deleted records
      active(query) {
        query.whereNull('deleted_at');
      },

      // Filter by tenant
      forTenant(query, tenantId) {
        if (tenantId) {
          query.where('tenant_id', tenantId);
        }
      },

      // Order by creation date (newest first)
      newest(query) {
        query.orderBy('created_at', 'desc');
      },

      // Order by creation date (oldest first)
      oldest(query) {
        query.orderBy('created_at', 'asc');
      },
    };
  }

  /**
   * Soft delete functionality
   */
  async softDelete() {
    return this.$query().patch({
      deleted_at: new Date().toISOString(),
    });
  }

  /**
   * Restore soft deleted record
   */
  async restore() {
    return this.$query().patch({
      deleted_at: null,
    });
  }

  /**
   * Check if record is soft deleted
   */
  get isDeleted() {
    return !!this.deleted_at;
  }

  /**
   * Format dates for JSON output
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Remove sensitive fields from JSON output
    delete json.deleted_at;

    // Format dates
    if (json.created_at) {
      json.created_at = new Date(json.created_at).toISOString();
    }
    if (json.updated_at) {
      json.updated_at = new Date(json.updated_at).toISOString();
    }

    return json;
  }

  /**
   * Validation error handling
   */
  static createValidationError({ type, message, data }) {
    const error = new Error(message || 'Validation failed');
    error.name = 'ValidationError';
    error.type = type || 'ValidationError';
    error.data = data;
    // Log detailed validation info during tests to aid debugging
    if (process.env.NODE_ENV === 'test' && data) {
      try {
        // Prefer concise, structured logging
        // eslint-disable-next-line no-console
        console.error('ValidationError details:', JSON.stringify(data, null, 2));
      } catch (_) {
        // noop
      }
    }
    return error;
  }
}

module.exports = BaseModel;
