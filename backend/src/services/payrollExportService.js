const { stringify } = require('csv-stringify/sync');

class PayrollExportService {
  constructor(tenantDb) {
    this.db = tenantDb;
  }

  async getExportProfile(category, formatKey) {
    try {
      const row = await this.db('export_profiles')
        .where({ category, format_key: formatKey })
        .first();
      return row || null;
    } catch (_) {
      return null;
    }
  }

  // Build a row from a mapping profile columns [{header, source}] and a slip context
  buildRowFromMapping(columns = [], context = {}) {
    const get = (path) => {
      const [root, ...rest] = (path || '').split('.');
      let cur = context[root];
      for (const p of rest) { cur = cur ? cur[p] : undefined; }
      return cur;
    };
    const out = {};
    for (const col of columns) {
      const header = col.header || col.name || 'COL';
      const src = col.source || '';
      let val;
      switch (src) {
        case 'employee.id': val = get('employee.id'); break;
        case 'employee.first_name': val = get('employee.first_name'); break;
        case 'employee.last_name': val = get('employee.last_name'); break;
        case 'bank.account': val = get('bank.account'); break;
        case 'bank.name': val = get('bank.name'); break;
        case 'net': val = get('net'); break;
        case 'paye': val = get('paye'); break;
        case 'napsa_employee': val = get('napsa_employee'); break;
        case 'nhima_employee': val = get('nhima_employee'); break;
        case 'napsa_employer': val = get('napsa_employer'); break;
        case 'nhima_employer': val = get('nhima_employer'); break;
        case 'period': val = get('period'); break;
        case 'ref': val = get('ref'); break;
        default: val = ''; break;
      }
      out[header] = val == null ? '' : val;
    }
    return out;
  }

  validateAccountNumber(account, regexStr) {
    try {
      const re = new RegExp(regexStr);
      return re.test(String(account || ''));
    } catch (_) {
      // fallback to numeric >= 6
      return /^[0-9]{6,}$/.test(String(account || ''));
    }
  }

  async getRunById(runId) {
    return this.db('payroll_runs').where({ id: runId }).first();
  }

  async getPayslips(runId) {
    return this.db('payslips').where({ run_id: runId }).orderBy('created_at', 'asc');
  }

  async getPayslipsWithEmployee(runId) {
    return this.db('payslips as p')
      .leftJoin('employees as e', 'e.id', 'p.employee_id')
      .select(
        'p.*',
        'e.first_name',
        'e.last_name',
        'e.bank_name',
        'e.bank_account_number',
        'e.bank_branch',
        'e.bank_swift_code',
      )
      .where('p.run_id', runId)
      .orderBy('p.created_at', 'asc');
  }

  toCsv(rows) {
    return stringify(rows, { header: true });
  }

  toCsvWithDelimiter(rows, delimiter) {
    const dlm = delimiter === 'tab' ? '\t' : ',';
    return stringify(rows, { header: true, delimiter: dlm });
  }

  async exportBankCsvByFormat(runId, format = 'generic', opts = {}) {
    const run = await this.getRunById(runId);
    if (!run) throw new Error('Run not found');
    const slips = await this.getPayslipsWithEmployee(runId);
    const period = run ? `${run.period_year}-${String(run.period_month).padStart(2, '0')}` : '';

    const fmt = (format || 'generic').toLowerCase();
    const delimiter = (opts?.delimiter || 'csv').toLowerCase();
    const ref = opts?.ref || null;
    const validateAccounts = !!opts?.validateAccounts;

    const addRef = (row, colName = 'Reference') => {
      if (ref) row[colName] = ref;
      return row;
    };
    const addAccValid = (row, colName = 'account_valid', acctNumber) => {
      if (validateAccounts) {
        const regex = (profile && profile.validation && profile.validation.accountValidation)
          ? profile.validation.accountValidation
          : null;
        if (regex) {
          row[colName] = this.validateAccountNumber(acctNumber, regex) ? 'OK' : 'INVALID';
        } else {
          row[colName] = 'UNKNOWN';
        }
      }
      return row;
    };

    if (fmt === 'stanbic') {
      const profile = await this.getExportProfile('bank', 'stanbic');
      const rows = profile ? slips.map((s) => this.buildRowFromMapping(profile.columns, {
        employee: { id: s.employee_id, first_name: s.first_name, last_name: s.last_name },
        bank: { account: s.bank_account_number, name: s.bank_name },
        net: Number(s.net || 0).toFixed(2),
        period,
        ref,
      })) : slips.map((s) => addRef(addAccValid({
        AccountNumber: s.bank_account_number || '',
        BeneficiaryName: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
        Amount: Number(s.net || 0).toFixed(2),
      }, 'account_valid', s.bank_account_number)));
      const useDelim = profile?.delimiter || delimiter;
      return this.toCsvWithDelimiter(rows, useDelim);
    }
    if (fmt === 'zanaco') {
      const profile = await this.getExportProfile('bank', 'zanaco');
      const rows = profile ? slips.map((s) => this.buildRowFromMapping(profile.columns, {
        employee: { id: s.employee_id, first_name: s.first_name, last_name: s.last_name },
        bank: { account: s.bank_account_number, name: s.bank_name },
        net: Number(s.net || 0).toFixed(2),
        period,
        ref,
      })) : slips.map((s) => addRef(addAccValid({
        ACCOUNT_NO: s.bank_account_number || '',
        BENEFICIARY: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
        AMOUNT: Number(s.net || 0).toFixed(2),
      }, 'account_valid', s.bank_account_number)));
      const useDelim = profile?.delimiter || delimiter;
      return this.toCsvWithDelimiter(rows, useDelim);
    }
    if (fmt === 'standard' || fmt === 'standard_chartered' || fmt === 'scb') {
      const profile = await this.getExportProfile('bank', 'standard');
      const rows = profile ? slips.map((s) => this.buildRowFromMapping(profile.columns, {
        employee: { id: s.employee_id, first_name: s.first_name, last_name: s.last_name },
        bank: { account: s.bank_account_number, name: s.bank_name },
        net: Number(s.net || 0).toFixed(2),
        period,
        ref,
      })) : slips.map((s) => addRef(addAccValid({
        ACC_NO: s.bank_account_number || '',
        NAME: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
        AMT: Number(s.net || 0).toFixed(2),
        NARRATION: `Salary ${period}`,
      }, 'account_valid', s.bank_account_number)));
      const useDelim = profile?.delimiter || delimiter;
      return this.toCsvWithDelimiter(rows, useDelim);
    }

    // Default generic export
    const profile = await this.getExportProfile('bank', 'generic');
    const rows = profile ? slips.map((s) => this.buildRowFromMapping(profile.columns, {
      employee: { id: s.employee_id, first_name: s.first_name, last_name: s.last_name },
      bank: { account: s.bank_account_number, name: s.bank_name },
      net: Number(s.net || 0).toFixed(2),
      period,
      ref,
    })) : slips.map((s) => addRef(addAccValid({
      employee_id: s.employee_id || '',
      employee_name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
      bank_name: s.bank_name || '',
      bank_account_number: s.bank_account_number || '',
      bank_branch: s.bank_branch || '',
      bank_swift_code: s.bank_swift_code || '',
      net_amount: Number(s.net || 0).toFixed(2),
    }, 'account_valid', s.bank_account_number)));
    const useDelim = profile?.delimiter || delimiter;
    return this.toCsvWithDelimiter(rows, useDelim);
  }

  async exportBankCsv(runId) {
    return this.exportBankCsvByFormat(runId, 'generic');
  }

  async exportStatutoryCsvByFormat(runId, format = 'generic', opts = {}) {
    const run = await this.getRunById(runId);
    if (!run) throw new Error('Run not found');
    const slips = await this.getPayslips(runId);
    const delimiter = (opts?.delimiter || 'csv').toLowerCase();

    const fmt = (format || 'generic').toLowerCase();
    if (fmt === 'zra') {
      // Minimal example for ZRA-like format
      const rows = slips.map((s) => ({
        TPIN: s.details?.employee?.tpin || '',
        EMPLOYEE: `${s.details?.employee?.first_name || ''} ${s.details?.employee?.last_name || ''}`.trim(),
        PAYE: Number(s.deductions?.paye || 0).toFixed(2),
      }));
      return this.toCsvWithDelimiter(rows, delimiter);
    }

    // Generic statutory export (employee + statutory breakdown)
    const rows = slips.map((s) => {
      const emp = s.details?.employee || {};
      const paye = s.deductions?.paye || 0;
      const napsaEmp = s.deductions?.napsa_employee || 0;
      const nhimaEmp = s.deductions?.nhima_employee || 0;
      const napsaEr = s.details?.employerContributions?.napsa || 0;
      const nhimaEr = s.details?.employerContributions?.nhima || 0;
      return {
        employee_id: emp.id || '',
        employee_name: `${emp.first_name || ''} ${emp.last_name || ''}`.trim(),
        paye: Number(paye || 0).toFixed(2),
        napsa_employee: Number(napsaEmp || 0).toFixed(2),
        nhima_employee: Number(nhimaEmp || 0).toFixed(2),
        napsa_employer: Number(napsaEr || 0).toFixed(2),
        nhima_employer: Number(nhimaEr || 0).toFixed(2),
      };
    });
    return this.toCsvWithDelimiter(rows, delimiter);
  }

  async exportStatutoryCsv(runId) {
    return this.exportStatutoryCsvByFormat(runId, 'generic');
  }

  async exportGlCsvByFormat(runId, format = 'generic', opts = {}) {
    const run = await this.getRunById(runId);
    if (!run) throw new Error('Run not found');

    const gross = Number(run.total_gross || 0);
    const paye = Number(run.total_paye || 0);
    const napsaEmp = Number(run.total_napsa_employee || 0);
    const nhimaEmp = Number(run.total_nhima_employee || 0);
    const net = Number(run.total_net || 0);
    const napsaEr = Number(run.total_napsa_employer || 0);
    const nhimaEr = Number(run.total_nhima_employer || 0);
    const employerCosts = Number(run.total_employer_costs || (napsaEr + nhimaEr));
    const delimiter = (opts?.delimiter || 'csv').toLowerCase();
    const ref = opts?.ref || '';

    const fmt = (format || 'generic').toLowerCase();
    if (fmt === 'sage') {
      const rows = [
        {
          Account: 'Payroll Expense', Type: 'DR', Amount: gross.toFixed(2), Reference: ref,
        },
        {
          Account: 'Employer Contributions Expense', Type: 'DR', Amount: employerCosts.toFixed(2), Reference: ref,
        },
        {
          Account: 'PAYE Payable', Type: 'CR', Amount: paye.toFixed(2), Reference: ref,
        },
        {
          Account: 'NAPSA Payable (Emp)', Type: 'CR', Amount: napsaEmp.toFixed(2), Reference: ref,
        },
        {
          Account: 'NHIMA Payable (Emp)', Type: 'CR', Amount: nhimaEmp.toFixed(2), Reference: ref,
        },
        {
          Account: 'NAPSA Payable (Er)', Type: 'CR', Amount: napsaEr.toFixed(2), Reference: ref,
        },
        {
          Account: 'NHIMA Payable (Er)', Type: 'CR', Amount: nhimaEr.toFixed(2), Reference: ref,
        },
        {
          Account: 'Net Payroll Payable', Type: 'CR', Amount: net.toFixed(2), Reference: ref,
        },
      ];
      return this.toCsvWithDelimiter(rows, delimiter);
    }

    const rows = [
      { account: 'Payroll Expense', type: 'DR', amount: gross.toFixed(2) },
      { account: 'Employer Contributions Expense', type: 'DR', amount: employerCosts.toFixed(2) },
      { account: 'PAYE Payable', type: 'CR', amount: paye.toFixed(2) },
      { account: 'NAPSA Payable (Emp)', type: 'CR', amount: napsaEmp.toFixed(2) },
      { account: 'NHIMA Payable (Emp)', type: 'CR', amount: nhimaEmp.toFixed(2) },
      { account: 'NAPSA Payable (Er)', type: 'CR', amount: napsaEr.toFixed(2) },
      { account: 'NHIMA Payable (Er)', type: 'CR', amount: nhimaEr.toFixed(2) },
      { account: 'Net Payroll Payable', type: 'CR', amount: net.toFixed(2) },
    ];
    return this.toCsvWithDelimiter(rows, delimiter);
  }

  async exportGlCsv(runId) {
    return this.exportGlCsvByFormat(runId, 'generic');
  }
}

module.exports = PayrollExportService;
