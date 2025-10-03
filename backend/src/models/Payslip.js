/**
 * Payslip Model
 * Represents an individual payslip with validation and relationships
 */

const BaseModel = require('./BaseModel');

class Payslip extends BaseModel {
  static get tableName() {
    return 'payslips';
  }

  static get idColumn() {
    return 'id';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['run_id', 'employee_id', 'period_year', 'period_month'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        run_id: { type: 'string', format: 'uuid' },
        employee_id: { type: 'string', format: 'uuid' },
        period_year: { type: 'integer', minimum: 2020, maximum: 2100 },
        period_month: { type: 'integer', minimum: 1, maximum: 12 },
        earnings: {
          type: 'object',
          properties: {
            basic: { type: 'number', minimum: 0 },
            allowances: { type: 'number', minimum: 0 },
            allowances_breakdown: {
              type: 'object',
              properties: {
                taxable: { type: 'number', minimum: 0 },
                non_taxable: { type: 'number', minimum: 0 },
              },
            },
          },
        },
        deductions: {
          type: 'object',
          properties: {
            paye: { type: 'number', minimum: 0 },
            napsa_employee: { type: 'number', minimum: 0 },
            nhima_employee: { type: 'number', minimum: 0 },
            other: { type: 'number', minimum: 0 },
          },
        },
        gross: { type: 'number', minimum: 0 },
        taxable: { type: 'number', minimum: 0 },
        net: { type: 'number' }, // Can be negative in rare cases
        details: { type: 'object' }, // Flexible object for additional details
        created_at: { type: 'string', format: 'date-time' },
        updated_at: { type: 'string', format: 'date-time' },
      },
    };
  }

  static get relationMappings() {
    const PayrollRun = require('./PayrollRun');
    const Employee = require('./Employee');

    return {
      payrollRun: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: PayrollRun,
        join: {
          from: 'payslips.run_id',
          to: 'payroll_runs.id',
        },
      },
      employee: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: Employee,
        join: {
          from: 'payslips.employee_id',
          to: 'employees.id',
        },
      },
    };
  }

  $beforeInsert() {
    const now = new Date().toISOString();
    this.created_at = now;
    this.updated_at = now;

    // Generate UUID if not provided
    if (!this.id) {
      this.id = require('uuid').v4();
    }
  }

  $beforeUpdate() {
    this.updated_at = new Date().toISOString();
  }

  /**
   * Get total earnings (gross pay)
   */
  get totalEarnings() {
    return this.gross || 0;
  }

  /**
   * Get total deductions
   */
  get totalDeductions() {
    if (!this.deductions) return 0;
    const {
      paye = 0, napsa_employee = 0, nhima_employee = 0, other = 0,
    } = this.deductions;
    return paye + napsa_employee + nhima_employee + other;
  }

  /**
   * Get net pay
   */
  get netPay() {
    return this.net || 0;
  }

  /**
   * Get basic salary
   */
  get basicSalary() {
    return this.earnings?.basic || 0;
  }

  /**
   * Get total allowances
   */
  get totalAllowances() {
    return this.earnings?.allowances || 0;
  }

  /**
   * Get PAYE tax
   */
  get payeTax() {
    return this.deductions?.paye || 0;
  }

  /**
   * Get NAPSA employee contribution
   */
  get napsaEmployee() {
    return this.deductions?.napsa_employee || 0;
  }

  /**
   * Get NHIMA employee contribution
   */
  get nhimaEmployee() {
    return this.deductions?.nhima_employee || 0;
  }

  /**
   * Get other deductions
   */
  get otherDeductions() {
    return this.deductions?.other || 0;
  }

  /**
   * Get employer contributions from details
   */
  get employerContributions() {
    return this.details?.employerContributions || {
      napsa: 0,
      nhima: 0,
      total: 0,
    };
  }

  /**
   * Get period display string
   */
  get periodDisplay() {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    return `${months[this.period_month - 1]} ${this.period_year}`;
  }

  /**
   * Get employee display name from details
   */
  get employeeDisplayName() {
    const emp = this.details?.employee;
    if (emp && emp.first_name && emp.last_name) {
      return `${emp.first_name} ${emp.last_name}`;
    }
    return 'Unknown Employee';
  }

  /**
   * Custom validation to ensure payslip consistency
   */
  $validate(json, options) {
    // Call parent validation first
    const result = super.$validate(json, options);

    // Validate that net pay is calculated correctly
    if (json.earnings && json.deductions && json.gross && json.net !== undefined) {
      const expectedGross = (json.earnings.basic || 0) + (json.earnings.allowances || 0);
      const expectedDeductions = (json.deductions.paye || 0)
                                + (json.deductions.napsa_employee || 0)
                                + (json.deductions.nhima_employee || 0)
                                + (json.deductions.other || 0);
      const expectedNet = expectedGross - expectedDeductions;

      // Allow for small rounding differences (1 cent)
      if (Math.abs(json.gross - expectedGross) > 0.01) {
        throw this.constructor.createValidationError({
          message: 'Gross pay calculation is incorrect',
          type: 'ModelValidationError',
        });
      }

      if (Math.abs(json.net - expectedNet) > 0.01) {
        throw this.constructor.createValidationError({
          message: 'Net pay calculation is incorrect',
          type: 'ModelValidationError',
        });
      }
    }

    return result;
  }

  /**
   * Format currency amount for display
   */
  static formatCurrency(amount, currency = 'ZMW') {
    const formatter = new Intl.NumberFormat('en-ZM', {
      style: 'currency',
      currency,
    });
    return formatter.format(amount || 0);
  }

  /**
   * Get formatted gross pay
   */
  get formattedGross() {
    return Payslip.formatCurrency(this.gross);
  }

  /**
   * Get formatted net pay
   */
  get formattedNet() {
    return Payslip.formatCurrency(this.net);
  }

  /**
   * Get formatted total deductions
   */
  get formattedTotalDeductions() {
    return Payslip.formatCurrency(this.totalDeductions);
  }
}

module.exports = Payslip;
