/**
 * Employee Model for Rapsody Payroll System
 * Manages detailed employee information and payroll data
 */

const BaseModel = require('./BaseModel');

class Employee extends BaseModel {
  static get tableName() {
    return 'employees';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['tenant_id', 'employee_id', 'first_name', 'last_name', 'department_id', 'position_id', 'hire_date', 'basic_salary'],
      properties: {
        ...BaseModel.jsonSchema.properties,
        tenant_id: { type: 'string', format: 'uuid' },
        user_id: { type: ['string', 'null'], format: 'uuid' },
        employee_id: { type: 'string', minLength: 1, maxLength: 50 },
        first_name: { type: 'string', minLength: 2, maxLength: 100 },
        last_name: { type: 'string', minLength: 2, maxLength: 100 },
        middle_name: { type: ['string', 'null'], maxLength: 100 },
        email: { type: ['string', 'null'], format: 'email', maxLength: 255 },
        phone_primary: { type: ['string', 'null'], maxLength: 20 },
        phone_secondary: { type: ['string', 'null'], maxLength: 20 },
        date_of_birth: { type: ['string', 'null'], format: 'date' },
        gender: { type: ['string', 'null'], enum: ['male', 'female', 'other'] },
        marital_status: { type: ['string', 'null'], enum: ['single', 'married', 'divorced', 'widowed'] },
        national_id: { type: ['string', 'null'], maxLength: 50 },
        passport_number: { type: ['string', 'null'], maxLength: 50 },
        address: { type: ['string', 'null'] },
        city: { type: ['string', 'null'], maxLength: 100 },
        postal_code: { type: ['string', 'null'], maxLength: 20 },
        emergency_contact_name: { type: ['string', 'null'], maxLength: 100 },
        emergency_contact_phone: { type: ['string', 'null'], maxLength: 20 },
        emergency_contact_relationship: { type: ['string', 'null'], maxLength: 50 },
        department_id: { type: 'string', format: 'uuid' },
        position_id: { type: 'string', format: 'uuid' },
        supervisor_id: { type: ['string', 'null'], format: 'uuid' },
        hire_date: { type: 'string', format: 'date' },
        termination_date: { type: ['string', 'null'], format: 'date' },
        employment_status: {
          type: 'string',
          enum: ['active', 'terminated', 'suspended', 'on_leave'],
          default: 'active',
        },
        employment_type: {
          type: 'string',
          enum: ['full_time', 'part_time', 'contract', 'temporary'],
          default: 'full_time',
        },
        basic_salary: { type: 'number', minimum: 0 },
        salary_frequency: {
          type: 'string',
          enum: ['monthly', 'bi_weekly', 'weekly'],
          default: 'monthly',
        },
        paye_number: { type: ['string', 'null'], maxLength: 50 },
        napsa_number: { type: ['string', 'null'], maxLength: 50 },
        nhima_number: { type: ['string', 'null'], maxLength: 50 },
        tax_exempt_amount: { type: 'number', minimum: 0, default: 0 },
        is_tax_exempt: { type: 'boolean', default: false },
        bank_name: { type: ['string', 'null'], maxLength: 100 },
        bank_account_number: { type: ['string', 'null'], maxLength: 50 },
        bank_branch: { type: ['string', 'null'], maxLength: 100 },
        bank_swift_code: { type: ['string', 'null'], maxLength: 20 },
      },
    };
  }

  static get relationMappings() {
    const Tenant = require('./Tenant');
    const User = require('./User');
    const Department = require('./Department');
    const Position = require('./Position');

    return {
      tenant: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Tenant,
        join: {
          from: 'employees.tenant_id',
          to: 'tenants.id',
        },
      },

      user: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'employees.user_id',
          to: 'users.id',
        },
      },

      department: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Department,
        join: {
          from: 'employees.department_id',
          to: 'departments.id',
        },
      },

      position: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Position,
        join: {
          from: 'employees.position_id',
          to: 'positions.id',
        },
      },

      supervisor: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Employee,
        join: {
          from: 'employees.supervisor_id',
          to: 'employees.id',
        },
      },

      subordinates: {
        relation: BaseModel.HasManyRelation,
        modelClass: Employee,
        join: {
          from: 'employees.id',
          to: 'employees.supervisor_id',
        },
      },
    };
  }

  /**
   * Custom modifiers for Employee queries
   */
  static get modifiers() {
    return {
      ...BaseModel.modifiers,

      activeOnly(query) {
        query.where('employment_status', 'active');
      },

      byStatus(query, status) {
        query.where('employment_status', status);
      },

      byDepartment(query, departmentId) {
        query.where('department_id', departmentId);
      },

      byPosition(query, positionId) {
        query.where('position_id', positionId);
      },

      bySupervisor(query, supervisorId) {
        query.where('supervisor_id', supervisorId);
      },

      hired(query, fromDate, toDate) {
        if (fromDate) query.where('hire_date', '>=', fromDate);
        if (toDate) query.where('hire_date', '<=', toDate);
      },

      withBasicInfo(query) {
        query.withGraphJoined('[department, position, supervisor]');
      },
    };
  }

  /**
   * Before insert - normalize employee ID and email
   */
  async $beforeInsert(context) {
    await super.$beforeInsert(context);

    if (this.employee_id) {
      this.employee_id = this.employee_id.toUpperCase().trim();
    }

    if (this.email) {
      this.email = this.email.toLowerCase().trim();
    }
  }

  /**
   * Before update - normalize employee ID and email
   */
  async $beforeUpdate(opt, context) {
    await super.$beforeUpdate(opt, context);

    if (this.employee_id) {
      this.employee_id = this.employee_id.toUpperCase().trim();
    }

    if (this.email) {
      this.email = this.email.toLowerCase().trim();
    }
  }

  /**
   * Get full name
   */
  get fullName() {
    const parts = [this.first_name, this.middle_name, this.last_name].filter(Boolean);
    return parts.join(' ');
  }

  /**
   * Get age (if date of birth is available)
   */
  get age() {
    if (!this.date_of_birth) return null;
    const today = new Date();
    const birthDate = new Date(this.date_of_birth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  }

  /**
   * Check if employee is currently active
   */
  get isActive() {
    return this.employment_status === 'active';
  }

  /**
   * Get years of service
   */
  get yearsOfService() {
    const today = new Date();
    const hireDate = new Date(this.hire_date);
    const termDate = this.termination_date ? new Date(this.termination_date) : today;

    const endDate = termDate > today ? today : termDate;
    const years = (endDate - hireDate) / (365.25 * 24 * 60 * 60 * 1000);
    return Math.max(0, Math.floor(years * 10) / 10); // Round to 1 decimal
  }

  /**
   * Terminate employee
   */
  async terminate(terminationDate = new Date(), reason = null) {
    const formattedDate = terminationDate instanceof Date
      ? terminationDate.toISOString().slice(0, 10)
      : terminationDate;
    const updateData = {
      employment_status: 'terminated',
      termination_date: formattedDate,
    };

    await this.$query().patch(updateData);
    Object.assign(this, updateData);

    // Also deactivate associated user account if exists
    if (this.user_id) {
      const User = require('./User');
      await User.query().findById(this.user_id).patch({ is_active: false });
    }
  }

  /**
   * Reactivate employee
   */
  async reactivate() {
    const updateData = {
      employment_status: 'active',
      termination_date: null,
    };

    await this.$query().patch(updateData);
    Object.assign(this, updateData);
  }

  /**
   * Update salary
   */
  async updateSalary(newSalary, effectiveDate = new Date()) {
    // Validate salary against position range
    let { position } = this;
    if (!position) {
      try {
        position = await this.$relatedQuery('position');
      } catch (e) {
        // ignore if relation not available; validation will be skipped
      }
    }

    if (position) {
      if (!position.isSalaryInRange(newSalary)) {
        throw BaseModel.createValidationError({
          type: 'SalaryOutOfRange',
          message: `Salary ${newSalary} is outside the position range: ${position.salaryRangeFormatted}`,
        });
      }
    }

    await this.$query().patch({ basic_salary: newSalary });
    this.basic_salary = newSalary;

    // TODO: Add salary history tracking
    return newSalary;
  }

  /**
   * Calculate monthly gross salary
   */
  getMonthlyGrossSalary() {
    switch (this.salary_frequency) {
      case 'weekly':
        return this.basic_salary * 4.33; // Average weeks per month
      case 'bi_weekly':
        return this.basic_salary * 2.17; // Average bi-weeks per month
      case 'monthly':
      default:
        return this.basic_salary;
    }
  }

  /**
   * Format JSON output
   */
  $formatJson(json) {
    json = super.$formatJson(json);

    // Remove sensitive fields
    delete json.national_id;
    delete json.passport_number;
    delete json.bank_account_number;
    delete json.bank_swift_code;

    // Add computed fields
    json.full_name = this.fullName;
    json.age = this.age;
    json.is_active = this.isActive;
    json.years_of_service = this.yearsOfService;
    json.monthly_gross_salary = this.getMonthlyGrossSalary();

    // Format related data
    if (json.department) {
      json.department_name = json.department.name;
    }
    if (json.position) {
      json.position_title = json.position.title;
    }
    if (json.supervisor) {
      json.supervisor_name = json.supervisor.fullName || `${json.supervisor.first_name} ${json.supervisor.last_name}`;
    }

    return json;
  }

  /**
   * Validation before save
   */
  $validate(json, opt) {
    const validated = super.$validate(json, opt);

    const data = json || this;

    // Validate hire date not in future
    if (data.hire_date && new Date(data.hire_date) > new Date()) {
      throw BaseModel.createValidationError({
        type: 'InvalidHireDate',
        message: 'Hire date cannot be in the future',
      });
    }

    // Validate termination date after hire date
    if (data.termination_date && data.hire_date
        && new Date(data.termination_date) <= new Date(data.hire_date)) {
      throw BaseModel.createValidationError({
        type: 'InvalidTerminationDate',
        message: 'Termination date must be after hire date',
      });
    }

    // Validate email format if provided
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      throw BaseModel.createValidationError({
        type: 'InvalidEmail',
        message: 'Please provide a valid email address',
      });
    }

    return validated;
  }
}

module.exports = Employee;
