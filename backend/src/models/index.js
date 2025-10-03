/**
 * Model Initialization for Rapsody Payroll System
 * Sets up Objection.js with Knex and exports all models
 */

const { Model } = require('objection');
const knex = require('../config/database').db;

// Initialize Objection.js with the Knex instance
Model.knex(knex);

// Import all models
const BaseModel = require('./BaseModel');
const Tenant = require('./Tenant');
const User = require('./User');
const Department = require('./Department');
const Position = require('./Position');
const Employee = require('./Employee');
const PayrollRun = require('./PayrollRun');
const Payslip = require('./Payslip');

// Export all models
module.exports = {
  BaseModel,
  Tenant,
  User,
  Department,
  Position,
  Employee,
  PayrollRun,
  Payslip,

  // Convenience method to initialize models in other parts of the app
  initialize: () => {
    Model.knex(knex);
  },
};
