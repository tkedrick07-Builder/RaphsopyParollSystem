/**
 * License Management Service for Rapsody Payroll System
 * Handles employee license tracking, enforcement, and upgrade notifications
 * 
 * @author Rapsody Systems
 */

const { LicenseLimitError } = require('../middleware/errorHandler');
const { auditLog, info, warn, error } = require('../utils/logger');
const moment = require('moment');

/**
 * License Management Service
 * Enforces strict employee count limits and manages licensing
 */
class LicenseService {
  constructor(mainDb, tenantDb, tenantId) {
    this.mainDb = mainDb; // Main system database
    this.tenantDb = tenantDb; // Tenant-specific database
    this.tenantId = tenantId;
  }

  /**
   * Check if tenant can add new employees based on license limits
   * 
   * @param {number} additionalEmployees - Number of employees to add (default: 1)
   * @returns {Promise<Object>} License check result
   */
  async checkEmployeeLicenseLimit(additionalEmployees = 1) {
    try {
      // Get tenant information
      const tenant = await this.mainDb('tenants')
        .where({ id: this.tenantId })
        .first();

      if (!tenant) {
        throw new Error('Tenant not found');
      }

      // Get current active employee count
      const currentEmployeeCount = await this.getCurrentActiveEmployeeCount();

      // Get employee license limit
      const employeeLicense = await this.getEmployeeLicense();
      
      if (!employeeLicense) {
        throw new Error('No employee license found for tenant');
      }

      const licenseLimit = employeeLicense.limit_value;
      const newTotalEmployees = currentEmployeeCount + additionalEmployees;

      // Calculate usage percentage
      const currentUsagePercentage = (currentEmployeeCount / licenseLimit) * 100;
      const newUsagePercentage = (newTotalEmployees / licenseLimit) * 100;

      // Check if adding employees would exceed license
      const wouldExceedLimit = newTotalEmployees > licenseLimit;
      const isNearLimit = newUsagePercentage >= (process.env.LICENSE_WARNING_THRESHOLD || 80) * 100;

      return {
        canAddEmployees: !wouldExceedLimit,
        currentEmployeeCount,
        licenseLimit,
        remainingSlots: Math.max(0, licenseLimit - currentEmployeeCount),
        additionalEmployees,
        newTotalEmployees,
        currentUsagePercentage: Math.round(currentUsagePercentage * 100) / 100,
        newUsagePercentage: Math.round(newUsagePercentage * 100) / 100,
        isNearLimit,
        wouldExceedLimit,
        licenseExpiryDate: employeeLicense.expires_at,
        checkDate: new Date().toISOString()
      };

    } catch (err) {
      error('License limit check failed:', err);
      throw new Error(`License limit check failed: ${err.message}`);
    }
  }

  /**
   * Enforce license limits before employee operations
   * Throws LicenseLimitError if limits would be exceeded
   * 
   * @param {number} additionalEmployees - Number of employees to add
   * @param {Object} user - User performing the operation
   * @throws {LicenseLimitError} If license limits would be exceeded
   */
  async enforceEmployeeLicenseLimit(additionalEmployees = 1, user = null) {
    try {
      const licenseCheck = await this.checkEmployeeLicenseLimit(additionalEmployees);

      if (licenseCheck.wouldExceedLimit) {
        // Log license violation attempt
        auditLog('LICENSE_VIOLATION_ATTEMPT', user, 'employee_license', {
          currentCount: licenseCheck.currentEmployeeCount,
          licenseLimit: licenseCheck.licenseLimit,
          attemptedAddition: additionalEmployees,
          tenantId: this.tenantId
        });

        // Send notification to administrators
        await this.sendLicenseLimitNotification(licenseCheck, 'LIMIT_EXCEEDED', user);

        throw new LicenseLimitError(
          `Cannot add ${additionalEmployees} employee(s). ` +
          `Current: ${licenseCheck.currentEmployeeCount}/${licenseCheck.licenseLimit}. ` +
          `Please upgrade your license to add more employees.`
        );
      }

      // Send warning if approaching limit
      if (licenseCheck.isNearLimit && !licenseCheck.wouldExceedLimit) {
        await this.sendLicenseLimitNotification(licenseCheck, 'APPROACHING_LIMIT', user);
        
        warn('License limit approaching', {
          tenantId: this.tenantId,
          currentCount: licenseCheck.currentEmployeeCount,
          licenseLimit: licenseCheck.licenseLimit,
          usagePercentage: licenseCheck.newUsagePercentage
        });
      }

      return licenseCheck;

    } catch (err) {
      if (err instanceof LicenseLimitError) {
        throw err;
      }
      error('License enforcement failed:', err);
      throw new Error(`License enforcement failed: ${err.message}`);
    }
  }

  /**
   * Get current active employee count for the tenant
   * 
   * @returns {Promise<number>} Current active employee count
   */
  async getCurrentActiveEmployeeCount() {
    try {
      const result = await this.tenantDb('employees')
        .count('id as count')
        .where({ is_active: true })
        .whereIn('employment_status', ['active', 'on_leave'])
        .first();

      return parseInt(result.count) || 0;
    } catch (err) {
      error('Failed to get current employee count:', err);
      throw new Error('Failed to get current employee count');
    }
  }

  /**
   * Get employee license information for the tenant
   * 
   * @returns {Promise<Object|null>} Employee license information
   */
  async getEmployeeLicense() {
    try {
      const license = await this.mainDb('tenant_licenses')
        .where({
          tenant_id: this.tenantId,
          license_type: 'employee_count',
          is_active: true
        })
        .where(function() {
          this.whereNull('expires_at')
            .orWhere('expires_at', '>', new Date());
        })
        .orderBy('expires_at', 'desc')
        .first();

      return license;
    } catch (err) {
      error('Failed to get employee license:', err);
      throw new Error('Failed to get employee license');
    }
  }

  /**
   * Update employee count after employee operations
   * 
   * @param {Object} user - User performing the operation
   */
  async updateEmployeeCount(user = null) {
    try {
      const currentCount = await this.getCurrentActiveEmployeeCount();

      // Update tenant record
      await this.mainDb('tenants')
        .where({ id: this.tenantId })
        .update({
          current_employee_count: currentCount,
          updated_at: new Date()
        });

      // Update license usage
      await this.mainDb('tenant_licenses')
        .where({
          tenant_id: this.tenantId,
          license_type: 'employee_count',
          is_active: true
        })
        .update({
          used_value: currentCount,
          updated_at: new Date()
        });

      // Log the update
      auditLog('EMPLOYEE_COUNT_UPDATE', user, 'license', {
        newCount: currentCount,
        tenantId: this.tenantId
      });

      info('Employee count updated', {
        tenantId: this.tenantId,
        newCount: currentCount
      });

      return currentCount;

    } catch (err) {
      error('Failed to update employee count:', err);
      throw new Error('Failed to update employee count');
    }
  }

  /**
   * Get license usage statistics for the tenant
   * 
   * @returns {Promise<Object>} License usage statistics
   */
  async getLicenseUsageStats() {
    try {
      const [tenant, employeeLicense, currentCount] = await Promise.all([
        this.mainDb('tenants').where({ id: this.tenantId }).first(),
        this.getEmployeeLicense(),
        this.getCurrentActiveEmployeeCount()
      ]);

      if (!tenant) {
        throw new Error('Tenant not found');
      }

      const stats = {
        tenantName: tenant.name,
        subscriptionPlan: tenant.subscription_plan,
        currentEmployeeCount: currentCount,
        maxEmployees: tenant.max_employees,
        employeeLicense: employeeLicense ? {
          licenseLimit: employeeLicense.limit_value,
          usedSlots: currentCount,
          remainingSlots: Math.max(0, employeeLicense.limit_value - currentCount),
          usagePercentage: employeeLicense.limit_value > 0 
            ? Math.round((currentCount / employeeLicense.limit_value) * 10000) / 100 
            : 0,
          expiryDate: employeeLicense.expires_at,
          isExpired: employeeLicense.expires_at ? moment().isAfter(employeeLicense.expires_at) : false,
          daysUntilExpiry: employeeLicense.expires_at 
            ? Math.max(0, moment(employeeLicense.expires_at).diff(moment(), 'days'))
            : null
        } : null,
        warnings: [],
        recommendations: []
      };

      // Add warnings and recommendations
      if (stats.employeeLicense) {
        const { usagePercentage, isExpired, daysUntilExpiry } = stats.employeeLicense;

        if (isExpired) {
          stats.warnings.push('Employee license has expired');
          stats.recommendations.push('Renew your employee license immediately');
        } else if (daysUntilExpiry !== null && daysUntilExpiry <= 30) {
          stats.warnings.push(`Employee license expires in ${daysUntilExpiry} day(s)`);
          stats.recommendations.push('Consider renewing your license before it expires');
        }

        if (usagePercentage >= 100) {
          stats.warnings.push('Employee license limit reached');
          stats.recommendations.push('Upgrade your license to add more employees');
        } else if (usagePercentage >= 80) {
          stats.warnings.push('Approaching employee license limit');
          stats.recommendations.push('Consider upgrading your license');
        }
      } else {
        stats.warnings.push('No employee license found');
        stats.recommendations.push('Contact support to set up employee licensing');
      }

      return stats;

    } catch (err) {
      error('Failed to get license usage stats:', err);
      throw new Error('Failed to get license usage stats');
    }
  }

  /**
   * Send license limit notification to administrators
   * 
   * @param {Object} licenseCheck - License check result
   * @param {string} notificationType - Type of notification
   * @param {Object} user - User who triggered the notification
   */
  async sendLicenseLimitNotification(licenseCheck, notificationType, user) {
    try {
      // Get tenant administrators
      const admins = await this.tenantDb('users')
        .whereIn('role', ['admin', 'hr_manager'])
        .where({ is_active: true });

      let title, message;
      
      switch (notificationType) {
        case 'LIMIT_EXCEEDED':
          title = 'Employee License Limit Exceeded';
          message = `Cannot add more employees. Current: ${licenseCheck.currentEmployeeCount}/${licenseCheck.licenseLimit}. Please upgrade your license.`;
          break;
        
        case 'APPROACHING_LIMIT':
          title = 'Approaching Employee License Limit';
          message = `You are using ${Math.round(licenseCheck.newUsagePercentage)}% of your employee license. Current: ${licenseCheck.newTotalEmployees}/${licenseCheck.licenseLimit}.`;
          break;
        
        default:
          title = 'License Notification';
          message = 'Please review your license usage.';
      }

      // Create notifications for administrators
      const notifications = admins.map(admin => ({
        user_id: admin.id,
        type: 'LICENSE_ALERT',
        title,
        message,
        data: {
          notificationType,
          licenseCheck,
          triggeredBy: user?.id || null
        },
        expires_at: moment().add(30, 'days').toDate()
      }));

      if (notifications.length > 0) {
        await this.tenantDb('notifications').insert(notifications);
        
        info('License notifications sent', {
          tenantId: this.tenantId,
          notificationType,
          recipientCount: notifications.length
        });
      }

      // TODO: Send email notifications if configured

    } catch (err) {
      error('Failed to send license notifications:', err);
      // Don't throw error - notifications are not critical
    }
  }

  /**
   * Validate tenant license status
   * Checks all license types and their validity
   * 
   * @returns {Promise<Object>} License validation result
   */
  async validateLicenseStatus() {
    try {
      const tenant = await this.mainDb('tenants').where({ id: this.tenantId }).first();
      
      if (!tenant) {
        throw new Error('Tenant not found');
      }

      const licenses = await this.mainDb('tenant_licenses')
        .where({ tenant_id: this.tenantId, is_active: true });

      const validation = {
        tenantId: this.tenantId,
        tenantStatus: tenant.status,
        licenseValidation: {
          isValid: true,
          issues: [],
          warnings: []
        },
        licenses: {}
      };

      // Check each license type
      for (const license of licenses) {
        const licenseInfo = {
          type: license.license_type,
          limit: license.limit_value,
          used: license.used_value,
          expiryDate: license.expires_at,
          isExpired: license.expires_at ? moment().isAfter(license.expires_at) : false,
          isValid: true
        };

        // Check expiry
        if (licenseInfo.isExpired) {
          licenseInfo.isValid = false;
          validation.licenseValidation.issues.push(`${license.license_type} license has expired`);
          validation.licenseValidation.isValid = false;
        }

        // Check usage limits
        if (license.used_value > license.limit_value) {
          licenseInfo.isValid = false;
          validation.licenseValidation.issues.push(`${license.license_type} usage exceeds limit`);
          validation.licenseValidation.isValid = false;
        }

        // Check for warnings
        const usagePercentage = license.limit_value > 0 ? (license.used_value / license.limit_value) * 100 : 0;
        if (usagePercentage >= 80 && usagePercentage < 100) {
          validation.licenseValidation.warnings.push(`${license.license_type} usage is at ${Math.round(usagePercentage)}%`);
        }

        validation.licenses[license.license_type] = licenseInfo;
      }

      return validation;

    } catch (err) {
      error('License validation failed:', err);
      throw new Error(`License validation failed: ${err.message}`);
    }
  }

  /**
   * Get license upgrade recommendations
   * 
   * @returns {Promise<Object>} Upgrade recommendations
   */
  async getLicenseUpgradeRecommendations() {
    try {
      const stats = await this.getLicenseUsageStats();
      const recommendations = {
        currentPlan: stats.subscriptionPlan,
        recommendations: [],
        estimatedGrowth: null,
        upgradeSuggestions: []
      };

      if (stats.employeeLicense) {
        const { usagePercentage, remainingSlots, licenseLimit } = stats.employeeLicense;

        // Calculate projected growth based on recent hiring
        const recentHiring = await this.getRecentHiringTrend();
        
        if (usagePercentage >= 90) {
          recommendations.recommendations.push({
            priority: 'HIGH',
            type: 'IMMEDIATE_UPGRADE',
            message: 'Immediate license upgrade recommended - you are at maximum capacity',
            suggestedLimit: Math.max(licenseLimit * 1.5, licenseLimit + 10)
          });
        } else if (usagePercentage >= 75) {
          recommendations.recommendations.push({
            priority: 'MEDIUM',
            type: 'PLANNED_UPGRADE',
            message: 'Consider upgrading your license soon to avoid disruption',
            suggestedLimit: Math.max(licenseLimit * 1.3, licenseLimit + 5)
          });
        }

        // Add growth-based recommendations
        if (recentHiring.monthlyGrowthRate > 0) {
          const projectedEmployeesIn6Months = Math.ceil(
            stats.currentEmployeeCount * Math.pow(1 + recentHiring.monthlyGrowthRate, 6)
          );
          
          recommendations.estimatedGrowth = {
            monthlyGrowthRate: recentHiring.monthlyGrowthRate,
            projectedIn6Months: projectedEmployeesIn6Months
          };

          if (projectedEmployeesIn6Months > licenseLimit) {
            recommendations.recommendations.push({
              priority: 'MEDIUM',
              type: 'GROWTH_BASED',
              message: `Based on current growth, you may need ${projectedEmployeesIn6Months} employee slots in 6 months`,
              suggestedLimit: Math.ceil(projectedEmployeesIn6Months * 1.2)
            });
          }
        }
      }

      return recommendations;

    } catch (err) {
      error('Failed to get upgrade recommendations:', err);
      throw new Error('Failed to get upgrade recommendations');
    }
  }

  /**
   * Get recent hiring trend for growth analysis
   * 
   * @returns {Promise<Object>} Hiring trend data
   */
  async getRecentHiringTrend() {
    try {
      const sixMonthsAgo = moment().subtract(6, 'months').toDate();
      
      const hiringData = await this.tenantDb('employees')
        .select(
          this.tenantDb.raw("DATE_TRUNC('month', hire_date) as hire_month"),
          this.tenantDb.raw('COUNT(*) as hires')
        )
        .where('hire_date', '>=', sixMonthsAgo)
        .where('is_active', true)
        .groupBy('hire_month')
        .orderBy('hire_month');

      if (hiringData.length === 0) {
        return { monthlyGrowthRate: 0, totalHires: 0 };
      }

      const totalHires = hiringData.reduce((sum, month) => sum + parseInt(month.hires), 0);
      const avgMonthlyHires = totalHires / 6;
      const currentEmployeeCount = await this.getCurrentActiveEmployeeCount();
      
      // Simple growth rate calculation
      const monthlyGrowthRate = currentEmployeeCount > 0 
        ? avgMonthlyHires / currentEmployeeCount 
        : 0;

      return {
        monthlyGrowthRate,
        totalHires,
        avgMonthlyHires,
        hiringData
      };

    } catch (err) {
      error('Failed to get hiring trend:', err);
      return { monthlyGrowthRate: 0, totalHires: 0 };
    }
  }
}

module.exports = LicenseService;
