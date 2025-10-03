/**
 * Position Model for Rapsody Payroll System
 * Manages job positions within departments
 */

const BaseModel = require('./BaseModel');

class Position extends BaseModel {
  static get tableName() {
    return 'positions';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['tenant_id', 'department_id', 'title', 'code'],
      properties: {
        ...BaseModel.jsonSchema.properties,
        tenant_id: { type: 'string', format: 'uuid' },
        department_id: { type: 'string', format: 'uuid' },
        title: { type: 'string', minLength: 2, maxLength: 100 },
        code: { type: 'string', minLength: 2, maxLength: 20 },
        description: { type: ['string', 'null'] },
        level: { type: ['string', 'null'], maxLength: 50 },
        min_salary: { type: ['number', 'null'], minimum: 0 },
        max_salary: { type: ['number', 'null'], minimum: 0 },
        employment_type: {
          type: 'string',
          enum: ['full_time', 'part_time', 'contract', 'temporary'],
          default: 'full_time',
        },
        is_active: { type: 'boolean', default: true },
      },
    };
  }

  static get relationMappings() {
    const Tenant = require('./Tenant');
    const Department = require('./Department');
    const Employee = require('./Employee');

    return {
      tenant: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Tenant,
        join: {
          from: 'positions.tenant_id',
          to: 'tenants.id',
        },
      },

      department: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Department,
        join: {
          from: 'positions.department_id',
          to: 'departments.id',
        },
      },

      employees: {
        relation: BaseModel.HasManyRelation,
        modelClass: Employee,
        join: {
          from: 'positions.id',
          to: 'employees.position_id',
        },
      },
    };
  }

  /**
   * Custom modifiers for Position queries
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

      byEmploymentType(query, type) {
        query.where('employment_type', type);
      },

      byLevel(query, level) {
        query.where('level', level);
      },

      withSalaryRange(query, minSalary, maxSalary) {
        if (minSalary) {
          query.where('min_salary', '>=', minSalary);
        }
        if (maxSalary) {
          query.where('max_salary', '<=', maxSalary);
        }
      },

      withDepartment(query) {
        query.withGraphJoined('department');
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
   * Get current employees in this position
   */
  async getCurrentEmployees() {
    return await this.$relatedQuery('employees')
      .modify('active')
      .where('employment_status', 'active');
  }

  /**
   * Get current employee count
   */
  async getCurrentEmployeeCount() {
    return await this.$relatedQuery('employees')
      .modify('active')
      .where('employment_status', 'active')
      .resultSize();
  }

  /**
   * Get salary range as formatted string
   */
  get salaryRangeFormatted() {
    if (this.min_salary && this.max_salary) {
      return `ZMW ${this.min_salary.toLocaleString()} - ${this.max_salary.toLocaleString()}`;
    } if (this.min_salary) {
      return `From ZMW ${this.min_salary.toLocaleString()}`;
    } if (this.max_salary) {
      return `Up to ZMW ${this.max_salary.toLocaleString()}`;
    }
    return 'Salary range not specified';
  }

  /**
   * Check if salary is within range
   */
  isSalaryInRange(salary) {
    if (this.min_salary && salary < this.min_salary) {
      return false;
    }
    if (this.max_salary && salary > this.max_salary) {
      return false;
    }
    return true;
  }

  /**
   * Get position statistics
   */
  async getStatistics() {
    const employees = await this.getCurrentEmployees();

    const salaries = employees.map((emp) => parseFloat(emp.basic_salary || 0));
    const totalSalary = salaries.reduce((sum, sal) => sum + sal, 0);
    const avgSalary = employees.length > 0 ? totalSalary / employees.length : 0;

    return {
      employee_count: employees.length,
      total_monthly_salaries: totalSalary,
      average_salary: avgSalary,
      min_actual_salary: employees.length > 0 ? Math.min(...salaries) : 0,
      max_actual_salary: employees.length > 0 ? Math.max(...salaries) : 0,
      salary_range: this.salaryRangeFormatted,
    };
  }

  /**
   * Format JSON output
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Add computed fields
    json.salary_range_formatted = this.salaryRangeFormatted;

    // Format department if loaded
    if (json.department) {
      json.department_name = json.department.name;
      json.department_code = json.department.code;
    }

    return json;
  }

  /**
   * Validation before save
   */
  $validate(json, opt) {
    const validated = super.$validate(json, opt);

    // Validate position code format
    if (this.code && !/^[A-Z0-9_-]+$/.test(this.code)) {
      throw BaseModel.createValidationError({
        type: 'InvalidCode',
        message: 'Position code can only contain uppercase letters, numbers, underscores, and dashes',
      });
    }

    // Validate salary range
    if (this.min_salary && this.max_salary && this.min_salary > this.max_salary) {
      throw BaseModel.createValidationError({
        type: 'InvalidSalaryRange',
        message: 'Minimum salary cannot be greater than maximum salary',
      });
    }

    // Validate employment type
    const validTypes = ['full_time', 'part_time', 'contract', 'temporary'];
    if (this.employment_type && !validTypes.includes(this.employment_type)) {
      throw BaseModel.createValidationError({
        type: 'InvalidEmploymentType',
        message: `Employment type must be one of: ${validTypes.join(', ')}`,
      });
    }

    return validated;
  }
}

module.exports = Position;
