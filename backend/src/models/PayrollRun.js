/**
 * PayrollRun Model
 * Represents a payroll run with validation and relationships
 */

const BaseModel = require('./BaseModel');

class PayrollRun extends BaseModel {
  static get tableName() {
    return 'payroll_runs';
  }

  static get idColumn() {
    return 'id';
  }

  static get jsonSchema() {
    return {
      type: 'object',
      required: ['period_year', 'period_month', 'status'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        period_year: { type: 'integer', minimum: 2020, maximum: 2100 },
        period_month: { type: 'integer', minimum: 1, maximum: 12 },
        status: {
          type: 'string',
          enum: ['draft', 'running', 'completed', 'finalized', 'cancelled'],
        },
        employee_count: { type: 'integer', minimum: 0 },
        total_gross: { type: 'number', minimum: 0 },
        total_net: { type: 'number', minimum: 0 },
        total_deductions: { type: 'number', minimum: 0 },
        total_paye: { type: 'number', minimum: 0 },
        total_napsa_employee: { type: 'number', minimum: 0 },
        total_nhima_employee: { type: 'number', minimum: 0 },
        total_napsa_employer: { type: 'number', minimum: 0 },
        total_nhima_employer: { type: 'number', minimum: 0 },
        total_employer_costs: { type: 'number', minimum: 0 },
        description: { type: ['string', 'null'] },
        metadata: { type: ['object', 'null'] },
        workflow_status: {
          type: 'string',
          enum: ['draft', 'pending_approval', 'approved', 'rejected'],
          default: 'draft',
        },
        rejection_reason: { type: ['string', 'null'] },
        created_by: { type: ['string', 'null'], format: 'uuid' },
        submitted_by: { type: ['string', 'null'], format: 'uuid' },
        approved_by: { type: ['string', 'null'], format: 'uuid' },
        rejected_by: { type: ['string', 'null'], format: 'uuid' },
        finalized_by: { type: ['string', 'null'], format: 'uuid' },
        submitted_at: { type: ['string', 'null'], format: 'date-time' },
        approved_at: { type: ['string', 'null'], format: 'date-time' },
        rejected_at: { type: ['string', 'null'], format: 'date-time' },
        finalized_at: { type: ['string', 'null'], format: 'date-time' },
        started_at: { type: ['string', 'null'], format: 'date-time' },
        finished_at: { type: ['string', 'null'], format: 'date-time' },
        created_at: { type: 'string', format: 'date-time' },
        updated_at: { type: 'string', format: 'date-time' },
      },
    };
  }

  static get relationMappings() {
    const Payslip = require('./Payslip');
    const User = require('./User');

    return {
      payslips: {
        relation: BaseModel.HasManyRelation,
        modelClass: Payslip,
        join: {
          from: 'payroll_runs.id',
          to: 'payslips.run_id',
        },
      },
      createdBy: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'payroll_runs.created_by',
          to: 'users.id',
        },
      },
      submittedBy: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'payroll_runs.submitted_by',
          to: 'users.id',
        },
      },
      approvedBy: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'payroll_runs.approved_by',
          to: 'users.id',
        },
      },
      rejectedBy: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'payroll_runs.rejected_by',
          to: 'users.id',
        },
      },
      finalizedBy: {
        relation: BaseModel.BelongsToOneRelation,
        modelClass: User,
        join: {
          from: 'payroll_runs.finalized_by',
          to: 'users.id',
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
   * Check if the payroll run can be modified (not finalized)
   */
  get canModify() {
    return this.status !== 'finalized';
  }

  /**
   * Check if the payroll run is finalized
   */
  get isFinalized() {
    return this.status === 'finalized';
  }

  /**
   * Check if the payroll run is approved
   */
  get isApproved() {
    return this.workflow_status === 'approved';
  }

  /**
   * Check if the payroll run can be finalized
   */
  get canFinalize() {
    return this.status === 'completed' && this.workflow_status === 'approved';
  }

  /**
   * Custom validation to ensure idempotency for finalized runs
   */
  $validate(json, options) {
    // Call parent validation first
    const result = super.$validate(json, options);

    // Idempotency policy: if this is an update and the run is finalized,
    // prevent modifications
    if (options?.old && options.old.status === 'finalized' && json.status !== 'finalized') {
      throw this.constructor.createValidationError({
        message: 'Cannot modify a finalized payroll run',
        type: 'ModelValidationError',
      });
    }

    return result;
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
}

module.exports = PayrollRun;
