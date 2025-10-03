/**
 * Zambian Tax Calculation Service
 * Handles PAYE, NAPSA, and NHIMA calculations according to Zambian tax law
 *
 * @author Rapsody Systems
 */

const Decimal = require('decimal.js');
const moment = require('moment');
const logger = require('../utils/logger');

/**
 * Zambian Tax Calculation Service
 * Implements current Zambian tax rates and calculations as of 2024
 */
class ZambianTaxCalculationService {
  constructor(tenantDb) {
    this.db = tenantDb;

    // Set decimal precision for accurate financial calculations
    Decimal.set({ precision: 28, rounding: 4 }); // Round half up
  }

  /**
   * Calculate PAYE (Pay As You Earn) tax
   * Based on Zambian tax brackets for the specified year
   *
   * @param {number} grossSalary - Monthly gross salary
   * @param {number} year - Tax year (defaults to current year)
   * @returns {Promise<Object>} PAYE calculation details
   */
  async calculatePAYE(grossSalary, year = new Date().getFullYear()) {
    try {
      // Get tax brackets for the year
      const taxBrackets = await this.db('tax_brackets')
        .where({ year, is_active: true })
        .orderBy('min_amount', 'asc');

      if (!taxBrackets || taxBrackets.length === 0) {
        throw new Error(`No tax brackets found for year ${year}`);
      }

      const gross = new Decimal(grossSalary);
      let remainingAmount = gross;
      let totalTax = new Decimal(0);
      const breakdown = [];

      // Calculate tax for each bracket
      for (const bracket of taxBrackets) {
        const minAmount = new Decimal(bracket.min_amount);
        const maxAmount = bracket.max_amount ? new Decimal(bracket.max_amount) : null;
        const taxRate = new Decimal(bracket.tax_rate);

        // Skip if we've already processed all the salary
        if (remainingAmount.lte(0)) break;

        // Skip if salary is below this bracket's minimum
        if (gross.lt(minAmount)) continue;

        // Calculate the taxable amount for this bracket
        let taxableAmount;
        if (maxAmount === null) {
          // No upper limit (highest bracket)
          taxableAmount = remainingAmount.minus(minAmount.minus(1)).max(0);
        } else {
          // Limited bracket
          const bracketMax = maxAmount.minus(minAmount.minus(1));
          const salaryInBracket = gross.minus(minAmount.minus(1));
          // Convert to Decimal before min/max to avoid method on Number
          taxableAmount = Decimal.min(new Decimal(salaryInBracket), new Decimal(bracketMax));
          if (taxableAmount.lt(0)) taxableAmount = new Decimal(0);
        }

        // Calculate tax for this bracket
        const bracketTax = taxableAmount.mul(taxRate);
        totalTax = totalTax.plus(bracketTax);

        // Add to breakdown
        if (bracketTax.gt(0)) {
          breakdown.push({
            bracket: `${bracket.min_amount} - ${bracket.max_amount || 'unlimited'}`,
            taxableAmount: taxableAmount.toNumber(),
            rate: taxRate.toNumber(),
            tax: bracketTax.toNumber(),
          });
        }

        // Update remaining amount
        remainingAmount = remainingAmount.minus(taxableAmount);
      }

      return {
        grossSalary: gross.toNumber(),
        totalTax: totalTax.toNumber(),
        netAfterPAYE: gross.minus(totalTax).toNumber(),
        effectiveRate: gross.gt(0) ? totalTax.div(gross).mul(100).toNumber() : 0,
        breakdown,
        calculationDate: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('PAYE calculation error:', error);
      throw new Error(`PAYE calculation failed: ${error.message}`);
    }
  }

  /**
   * Calculate NAPSA (National Pension Scheme Authority) contributions
   * Both employee and employer contributions
   *
   * @param {number} grossSalary - Monthly gross salary
   * @param {number} year - Tax year (defaults to current year)
   * @returns {Promise<Object>} NAPSA calculation details
   */
  async calculateNAPSA(grossSalary, year = new Date().getFullYear()) {
    try {
      // Get NAPSA rates for the year
      const napsaRate = await this.db('napsa_rates')
        .where({ year, is_active: true })
        .first();

      if (!napsaRate) {
        throw new Error(`No NAPSA rates found for year ${year}`);
      }

      const gross = new Decimal(grossSalary);
      const employeeRate = new Decimal(napsaRate.employee_rate);
      const employerRate = new Decimal(napsaRate.employer_rate);

      // Apply salary limits if specified
      let pensionableSalary = gross;
      if (napsaRate.min_salary && gross.lt(napsaRate.min_salary)) {
        pensionableSalary = new Decimal(0); // Below minimum threshold
      }
      if (napsaRate.max_salary && gross.gt(napsaRate.max_salary)) {
        pensionableSalary = new Decimal(napsaRate.max_salary);
      }

      const employeeContribution = pensionableSalary.mul(employeeRate);
      const employerContribution = pensionableSalary.mul(employerRate);
      const totalContribution = employeeContribution.plus(employerContribution);

      return {
        grossSalary: gross.toNumber(),
        pensionableSalary: pensionableSalary.toNumber(),
        employeeRate: employeeRate.mul(100).toNumber(), // Convert to percentage
        employerRate: employerRate.mul(100).toNumber(),
        employeeContribution: employeeContribution.toNumber(),
        employerContribution: employerContribution.toNumber(),
        totalContribution: totalContribution.toNumber(),
        calculationDate: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('NAPSA calculation error:', error);
      throw new Error(`NAPSA calculation failed: ${error.message}`);
    }
  }

  /**
   * Calculate NHIMA (National Health Insurance Management Authority) contributions
   * Both employee and employer contributions
   *
   * @param {number} grossSalary - Monthly gross salary
   * @param {number} year - Tax year (defaults to current year)
   * @returns {Promise<Object>} NHIMA calculation details
   */
  async calculateNHIMA(grossSalary, year = new Date().getFullYear()) {
    try {
      // Get NHIMA rates for the year
      const nhimaRate = await this.db('nhima_rates')
        .where({ year, is_active: true })
        .first();

      if (!nhimaRate) {
        throw new Error(`No NHIMA rates found for year ${year}`);
      }

      const gross = new Decimal(grossSalary);
      const employeeRate = new Decimal(nhimaRate.employee_rate);
      const employerRate = new Decimal(nhimaRate.employer_rate);

      // Apply salary limits if specified
      let contributableSalary = gross;
      if (nhimaRate.min_salary && gross.lt(nhimaRate.min_salary)) {
        contributableSalary = new Decimal(0); // Below minimum threshold
      }
      if (nhimaRate.max_salary && gross.gt(nhimaRate.max_salary)) {
        contributableSalary = new Decimal(nhimaRate.max_salary);
      }

      const employeeContribution = contributableSalary.mul(employeeRate);
      const employerContribution = contributableSalary.mul(employerRate);
      const totalContribution = employeeContribution.plus(employerContribution);

      return {
        grossSalary: gross.toNumber(),
        contributableSalary: contributableSalary.toNumber(),
        employeeRate: employeeRate.mul(100).toNumber(), // Convert to percentage
        employerRate: employerRate.mul(100).toNumber(),
        employeeContribution: employeeContribution.toNumber(),
        employerContribution: employerContribution.toNumber(),
        totalContribution: totalContribution.toNumber(),
        calculationDate: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('NHIMA calculation error:', error);
      throw new Error(`NHIMA calculation failed: ${error.message}`);
    }
  }

  /**
   * Calculate complete Zambian statutory deductions
   * Combines PAYE, NAPSA, and NHIMA calculations
   *
   * @param {number} grossSalary - Monthly gross salary
   * @param {Object} options - Calculation options
   * @returns {Promise<Object>} Complete statutory deductions
   */
  async calculateStatutoryDeductions(grossSalary, options = {}) {
    try {
      const year = options.year || new Date().getFullYear();

      // Calculate all statutory deductions
      const [payeResult, napsaResult, nhimaResult] = await Promise.all([
        this.calculatePAYE(grossSalary, year),
        this.calculateNAPSA(grossSalary, year),
        this.calculateNHIMA(grossSalary, year),
      ]);

      const gross = new Decimal(grossSalary);
      const totalStatutoryDeductions = new Decimal(payeResult.totalTax)
        .plus(napsaResult.employeeContribution)
        .plus(nhimaResult.employeeContribution);

      const netSalary = gross.minus(totalStatutoryDeductions);

      return {
        grossSalary: gross.toNumber(),
        paye: payeResult,
        napsa: napsaResult,
        nhima: nhimaResult,
        totalStatutoryDeductions: totalStatutoryDeductions.toNumber(),
        netSalaryAfterStatutory: netSalary.toNumber(),
        employerCosts: {
          napsa: napsaResult.employerContribution,
          nhima: nhimaResult.employerContribution,
          total: new Decimal(napsaResult.employerContribution)
            .plus(nhimaResult.employerContribution).toNumber(),
        },
        calculationDate: new Date().toISOString(),
        year,
      };
    } catch (error) {
      logger.error('Statutory deductions calculation error:', error);
      throw new Error(`Statutory deductions calculation failed: ${error.message}`);
    }
  }

  /**
   * Calculate annual tax projections
   * Useful for tax planning and projections
   *
   * @param {number} monthlySalary - Monthly gross salary
   * @param {Object} options - Calculation options
   * @returns {Promise<Object>} Annual tax projections
   */
  async calculateAnnualProjections(monthlySalary, options = {}) {
    try {
      const monthlyCalculation = await this.calculateStatutoryDeductions(monthlySalary, options);

      const monthly = {
        gross: new Decimal(monthlyCalculation.grossSalary),
        paye: new Decimal(monthlyCalculation.paye.totalTax),
        napsa: new Decimal(monthlyCalculation.napsa.employeeContribution),
        nhima: new Decimal(monthlyCalculation.nhima.employeeContribution),
        net: new Decimal(monthlyCalculation.netSalaryAfterStatutory),
      };

      return {
        monthly: {
          grossSalary: monthly.gross.toNumber(),
          paye: monthly.paye.toNumber(),
          napsa: monthly.napsa.toNumber(),
          nhima: monthly.nhima.toNumber(),
          totalDeductions: monthly.paye.plus(monthly.napsa).plus(monthly.nhima).toNumber(),
          netSalary: monthly.net.toNumber(),
        },
        annual: {
          grossSalary: monthly.gross.mul(12).toNumber(),
          paye: monthly.paye.mul(12).toNumber(),
          napsa: monthly.napsa.mul(12).toNumber(),
          nhima: monthly.nhima.mul(12).toNumber(),
          totalDeductions: monthly.paye.plus(monthly.napsa).plus(monthly.nhima).mul(12).toNumber(),
          netSalary: monthly.net.mul(12).toNumber(),
        },
        effectiveRates: {
          paye: monthly.gross.gt(0) ? monthly.paye.div(monthly.gross).mul(100).toNumber() : 0,
          napsa: monthly.gross.gt(0) ? monthly.napsa.div(monthly.gross).mul(100).toNumber() : 0,
          nhima: monthly.gross.gt(0) ? monthly.nhima.div(monthly.gross).mul(100).toNumber() : 0,
          total: monthly.gross.gt(0)
            ? monthly.paye.plus(monthly.napsa).plus(monthly.nhima).div(monthly.gross).mul(100)
              .toNumber() : 0,
        },
        calculationDate: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Annual projections calculation error:', error);
      throw new Error(`Annual projections calculation failed: ${error.message}`);
    }
  }

  /**
   * Validate tax rates and brackets configuration
   * Ensures tax configuration is valid and complete
   *
   * @param {number} year - Year to validate
   * @returns {Promise<Object>} Validation results
   */
  async validateTaxConfiguration(year = new Date().getFullYear()) {
    try {
      const issues = [];
      const warnings = [];

      // Check tax brackets
      const taxBrackets = await this.db('tax_brackets')
        .where({ year, is_active: true })
        .orderBy('min_amount', 'asc');

      if (!taxBrackets || taxBrackets.length === 0) {
        issues.push(`No tax brackets configured for year ${year}`);
      } else {
        // Check for gaps in tax brackets
        for (let i = 1; i < taxBrackets.length; i++) {
          const prevBracket = taxBrackets[i - 1];
          const currentBracket = taxBrackets[i];

          if (prevBracket.max_amount
              && currentBracket.min_amount !== prevBracket.max_amount + 1) {
            warnings.push(
              `Gap in tax brackets between ${prevBracket.max_amount} and ${currentBracket.min_amount}`,
            );
          }
        }
      }

      // Check NAPSA rates
      const napsaRates = await this.db('napsa_rates')
        .where({ year, is_active: true })
        .first();

      if (!napsaRates) {
        issues.push(`No NAPSA rates configured for year ${year}`);
      }

      // Check NHIMA rates
      const nhimaRates = await this.db('nhima_rates')
        .where({ year, is_active: true })
        .first();

      if (!nhimaRates) {
        issues.push(`No NHIMA rates configured for year ${year}`);
      }

      return {
        year,
        isValid: issues.length === 0,
        issues,
        warnings,
        configuration: {
          taxBrackets: taxBrackets ? taxBrackets.length : 0,
          napsaConfigured: !!napsaRates,
          nhimaConfigured: !!nhimaRates,
        },
        validationDate: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Tax configuration validation error:', error);
      throw new Error(`Tax configuration validation failed: ${error.message}`);
    }
  }

  /**
   * Get current tax rates summary
   * Provides a summary of all current tax rates
   *
   * @param {number} year - Year to get rates for
   * @returns {Promise<Object>} Tax rates summary
   */
  async getTaxRatesSummary(year = new Date().getFullYear()) {
    try {
      const [taxBrackets, napsaRates, nhimaRates] = await Promise.all([
        this.db('tax_brackets').where({ year, is_active: true }).orderBy('min_amount', 'asc'),
        this.db('napsa_rates').where({ year, is_active: true }).first(),
        this.db('nhima_rates').where({ year, is_active: true }).first(),
      ]);

      return {
        year,
        paye: {
          taxFreeThreshold: taxBrackets.find((b) => b.tax_rate === 0)?.max_amount || 0,
          brackets: taxBrackets.map((bracket) => ({
            range: `${bracket.min_amount} - ${bracket.max_amount || 'unlimited'}`,
            rate: `${(bracket.tax_rate * 100).toFixed(1)}%`,
          })),
        },
        napsa: napsaRates ? {
          employeeRate: `${(napsaRates.employee_rate * 100).toFixed(1)}%`,
          employerRate: `${(napsaRates.employer_rate * 100).toFixed(1)}%`,
          minSalary: napsaRates.min_salary,
          maxSalary: napsaRates.max_salary,
        } : null,
        nhima: nhimaRates ? {
          employeeRate: `${(nhimaRates.employee_rate * 100).toFixed(1)}%`,
          employerRate: `${(nhimaRates.employer_rate * 100).toFixed(1)}%`,
          minSalary: nhimaRates.min_salary,
          maxSalary: nhimaRates.max_salary,
        } : null,
        retrievedAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Tax rates summary error:', error);
      throw new Error(`Failed to get tax rates summary: ${error.message}`);
    }
  }
}

module.exports = ZambianTaxCalculationService;
