/**
 * Department Model for Rapsody Payroll System
 * Manages organizational departments and hierarchy
 */

const BaseModel = require('./BaseModel');

class Department extends BaseModel {
  static get tableName() {
    return 'departments';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['tenant_id', 'name', 'code'],
      properties: {
        ...BaseModel.jsonSchema.properties,
        tenant_id: { type: 'string', format: 'uuid' },
        name: { type: 'string', minLength: 2, maxLength: 100 },
        code: { type: 'string', minLength: 2, maxLength: 20 },
        description: { type: ['string', 'null'] },
        manager_id: { type: ['string', 'null'], format: 'uuid' },
        cost_center: { type: ['string', 'null'], maxLength: 50 },
        is_active: { type: 'boolean', default: true },
      },
    };
  }

  static get relationMappings() {
    const Tenant = require('./Tenant');
    const User = require('./User');
    const Position = require('./Position');
    const Employee = require('./Employee');

    return {
      tenant: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Tenant,
        join: {
          from: 'departments.tenant_id',
          to: 'tenants.id',
        },
      },

      manager: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'departments.manager_id',
          to: 'users.id',
        },
      },

      positions: {
        relation: BaseModel.HasManyRelation,
        modelClass: Position,
        join: {
          from: 'departments.id',
          to: 'positions.department_id',
        },
      },

      employees: {
        relation: BaseModel.HasManyRelation,
        modelClass: Employee,
        join: {
          from: 'departments.id',
          to: 'employees.department_id',
        },
      },
    };
  }

  /**
   * Custom modifiers for Department queries
   */
  static get modifiers() {
    return {
      ...BaseModel.modifiers,

      activeOnly(query) {
        query.where('is_active', true);
      },

      byCode(query, code) {
        query.where('code', code);
      },

      withManager(query) {
        query.withGraphJoined('manager');
      },

      withPositions(query) {
        query.withGraphJoined('positions');
      },

      withEmployeeCount(query) {
        query.withGraphJoined('employees')
          .groupBy('departments.id')
          .count('employees.id as employee_count');
      },
    };
  }

  /**
   * Before insert - normalize code
   */
  async $beforeInsert(context) {
    await super.$beforeInsert(context);

    if (this.code) {
      this.code = this.code.toUpperCase().trim();
    }
  }

  /**
   * Before update - normalize code
   */
  async $beforeUpdate(opt, context) {
    await super.$beforeUpdate(opt, context);

    if (this.code) {
      this.code = this.code.toUpperCase().trim();
    }
  }

  /**
   * Get active employees count
   */
  async getActiveEmployeeCount() {
    const Employee = require('./Employee');
    return await Employee.query()
      .where('department_id', this.id)
      .where('employment_status', 'active')
      .modify('active')
      .resultSize();
  }

  /**
   * Get active positions count
   */
  async getActivePositionCount() {
    const Position = require('./Position');
    return await Position.query()
      .where('department_id', this.id)
      .where('is_active', true)
      .modify('active')
      .resultSize();
  }

  /**
   * Get department hierarchy (manager -> employees)
   */
  async getHierarchy() {
    const employees = await this.$relatedQuery('employees')
      .modify('active')
      .where('employment_status', 'active')
      .withGraphJoined('[user, supervisor]');

    const manager = await this.$relatedQuery('manager')
      .modify('active');

    return {
      department: this,
      manager,
      employees: employees.map((emp) => ({
        ...emp,
        is_supervisor: emp.supervisor_id === null,
      })),
    };
  }

  /**
   * Assign manager to department
   */
  async assignManager(userId) {
    const User = require('./User');

    // Verify user exists and can manage
    const user = await User.query()
      .findById(userId)
      .where('tenant_id', this.tenant_id)
      .modify('active');

    if (!user) {
      throw BaseModel.createValidationError({
        type: 'UserNotFound',
        message: 'User not found or not active',
      });
    }

    if (!user.isSupervisor) {
      throw BaseModel.createValidationError({
        type: 'InsufficientPermissions',
        message: 'User does not have supervisor permissions',
      });
    }

    await this.$query().patch({ manager_id: userId });
    this.manager_id = userId;

    return user;
  }

  /**
   * Remove manager from department
   */
  async removeManager() {
    await this.$query().patch({ manager_id: null });
    this.manager_id = null;
  }

  /**
   * Get department budget summary
   */
  async getBudgetSummary() {
    const employees = await this.$relatedQuery('employees')
      .modify('active')
      .where('employment_status', 'active');

    const totalSalaries = employees.reduce((sum, emp) => sum + parseFloat(emp.basic_salary || 0), 0);

    return {
      employee_count: employees.length,
      total_monthly_salaries: totalSalaries,
      average_salary: employees.length > 0 ? totalSalaries / employees.length : 0,
    };
  }

  /**
   * Format JSON output
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Add computed fields if manager is loaded
    if (json.manager) {
      json.manager_name = json.manager.full_name || `${json.manager.first_name} ${json.manager.last_name}`;
    }

    return json;
  }

  /**
   * Validation before save
   */
  $validate(json, opt) {
    const validated = super.$validate(json, opt);

    // Validate department code format
    if (this.code && !/^[A-Z0-9_-]+$/.test(this.code)) {
      throw BaseModel.createValidationError({
        type: 'InvalidCode',
        message: 'Department code can only contain uppercase letters, numbers, underscores, and dashes',
      });
    }

    // Validate cost center format if provided
    if (this.cost_center && !/^[A-Z0-9-]+$/.test(this.cost_center)) {
      throw BaseModel.createValidationError({
        type: 'InvalidCostCenter',
        message: 'Cost center can only contain uppercase letters, numbers, and dashes',
      });
    }

    return validated;
  }
}

module.exports = Department;
