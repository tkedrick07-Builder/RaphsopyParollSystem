-- Rapsody Payroll System Database Schema
-- Multi-tenant Zambian payroll management system
-- Created: September 2025

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Main system database schema (master tenant information)
-- This database contains tenant information and system-wide settings

-- =============================================
-- TENANT MANAGEMENT TABLES
-- =============================================

-- Tenants table (main system database)
CREATE TABLE tenants (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    address TEXT,
    logo_url VARCHAR(500),
    website VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive', 'trial')),
    subscription_plan VARCHAR(50) DEFAULT 'basic',
    max_employees INTEGER DEFAULT 50,
    current_employee_count INTEGER DEFAULT 0,
    trial_ends_at TIMESTAMP,
    subscription_ends_at TIMESTAMP,
    branding_colors JSONB DEFAULT '{}',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tenant licenses table
CREATE TABLE tenant_licenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(50) REFERENCES tenants(id) ON DELETE CASCADE,
    license_type VARCHAR(50) NOT NULL, -- 'employee_count', 'feature_access', etc.
    limit_value INTEGER NOT NULL,
    used_value INTEGER DEFAULT 0,
    expires_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tenant users (system admins, super users)
CREATE TABLE tenant_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(50) REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin', -- 'super_admin', 'admin', 'owner'
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    two_factor_secret VARCHAR(32),
    two_factor_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- TENANT-SPECIFIC DATABASE SCHEMA
-- Each tenant gets their own database with this schema
-- =============================================

-- Users table (tenant database)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id VARCHAR(50) UNIQUE, -- Employee number
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'employee' CHECK (role IN ('admin', 'hr_manager', 'payroll_officer', 'supervisor', 'employee')),
    is_active BOOLEAN DEFAULT true,
    last_login TIMESTAMP,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP,
    password_changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    two_factor_secret VARCHAR(32),
    two_factor_enabled BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Departments table
CREATE TABLE departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    manager_id UUID REFERENCES users(id),
    budget DECIMAL(15,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Job titles/positions
CREATE TABLE positions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    department_id UUID REFERENCES departments(id),
    min_salary DECIMAL(15,2),
    max_salary DECIMAL(15,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employees table
CREATE TABLE employees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_number VARCHAR(50) UNIQUE NOT NULL,
    user_id UUID UNIQUE REFERENCES users(id),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    date_of_birth DATE,
    gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
    marital_status VARCHAR(20) CHECK (marital_status IN ('single', 'married', 'divorced', 'widowed')),
    nationality VARCHAR(50) DEFAULT 'Zambian',
    nrc_number VARCHAR(20) UNIQUE, -- National Registration Card
    passport_number VARCHAR(20),
    phone_primary VARCHAR(20),
    phone_secondary VARCHAR(20),
    email_personal VARCHAR(255),
    email_work VARCHAR(255),
    
    -- Address information
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    province VARCHAR(100),
    postal_code VARCHAR(10),
    
    -- Emergency contact
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    
    -- Employment details
    department_id UUID REFERENCES departments(id),
    position_id UUID REFERENCES positions(id),
    supervisor_id UUID REFERENCES employees(id),
    hire_date DATE NOT NULL,
    probation_end_date DATE,
    contract_type VARCHAR(20) DEFAULT 'permanent' CHECK (contract_type IN ('permanent', 'contract', 'temporary', 'intern')),
    employment_status VARCHAR(20) DEFAULT 'active' CHECK (employment_status IN ('active', 'on_leave', 'suspended', 'terminated', 'resigned')),
    termination_date DATE,
    termination_reason TEXT,
    
    -- Payroll information
    basic_salary DECIMAL(15,2) NOT NULL,
    pay_frequency VARCHAR(20) DEFAULT 'monthly' CHECK (pay_frequency IN ('weekly', 'bi_weekly', 'monthly', 'quarterly', 'annually')),
    currency VARCHAR(3) DEFAULT 'ZMW',
    bank_name VARCHAR(255),
    bank_account_number VARCHAR(50),
    bank_sort_code VARCHAR(20),
    
    -- Tax information
    tax_number VARCHAR(50), -- TPIN (Tax Payer Identification Number)
    napsa_number VARCHAR(50),
    nhima_number VARCHAR(50),
    
    -- Profile image
    profile_image_url VARCHAR(500),
    
    -- Metadata
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- Allowances configuration
CREATE TABLE allowance_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    is_taxable BOOLEAN DEFAULT true,
    is_pensionable BOOLEAN DEFAULT true, -- For NAPSA calculation
    calculation_type VARCHAR(20) DEFAULT 'fixed' CHECK (calculation_type IN ('fixed', 'percentage', 'formula')),
    default_amount DECIMAL(15,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employee allowances
CREATE TABLE employee_allowances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    allowance_type_id UUID REFERENCES allowance_types(id),
    amount DECIMAL(15,2) NOT NULL,
    percentage DECIMAL(5,2), -- If percentage-based
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Deduction types
CREATE TABLE deduction_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(50) DEFAULT 'voluntary' CHECK (category IN ('statutory', 'voluntary', 'loan', 'advance')),
    calculation_type VARCHAR(20) DEFAULT 'fixed' CHECK (calculation_type IN ('fixed', 'percentage', 'formula')),
    default_amount DECIMAL(15,2),
    max_percentage DECIMAL(5,2), -- Maximum percentage of salary that can be deducted
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employee deductions
CREATE TABLE employee_deductions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    deduction_type_id UUID REFERENCES deduction_types(id),
    amount DECIMAL(15,2) NOT NULL,
    percentage DECIMAL(5,2),
    effective_from DATE NOT NULL,
    effective_to DATE,
    remaining_balance DECIMAL(15,2), -- For loans/advances
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Leave types
CREATE TABLE leave_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    annual_entitlement INTEGER, -- Days per year
    max_carry_over INTEGER DEFAULT 0,
    is_paid BOOLEAN DEFAULT true,
    requires_medical_certificate BOOLEAN DEFAULT false,
    min_days_notice INTEGER DEFAULT 1,
    max_consecutive_days INTEGER,
    gender_specific VARCHAR(10) CHECK (gender_specific IN ('male', 'female', 'any')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Employee leave balances
CREATE TABLE employee_leave_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    leave_type_id UUID REFERENCES leave_types(id),
    year INTEGER NOT NULL,
    entitled_days DECIMAL(5,2) NOT NULL,
    used_days DECIMAL(5,2) DEFAULT 0,
    carry_over_days DECIMAL(5,2) DEFAULT 0,
    remaining_days DECIMAL(5,2) GENERATED ALWAYS AS (entitled_days + carry_over_days - used_days) STORED,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, leave_type_id, year)
);

-- Leave requests
CREATE TABLE leave_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    leave_type_id UUID REFERENCES leave_types(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days DECIMAL(5,2) NOT NULL,
    reason TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    rejection_reason TEXT,
    medical_certificate_url VARCHAR(500),
    handover_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Time tracking
CREATE TABLE time_cards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    clock_in TIME,
    clock_out TIME,
    break_start TIME,
    break_end TIME,
    total_hours DECIMAL(4,2),
    overtime_hours DECIMAL(4,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'present' CHECK (status IN ('present', 'absent', 'late', 'half_day', 'on_leave')),
    notes TEXT,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(employee_id, date)
);

-- Payroll periods
CREATE TABLE payroll_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL, -- e.g., "January 2025"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    payment_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'calculated', 'approved', 'paid', 'finalized')),
    total_gross DECIMAL(15,2) DEFAULT 0,
    total_net DECIMAL(15,2) DEFAULT 0,
    total_tax DECIMAL(15,2) DEFAULT 0,
    employee_count INTEGER DEFAULT 0,
    processed_by UUID REFERENCES users(id),
    processed_at TIMESTAMP,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Individual payroll records
CREATE TABLE payroll_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payroll_period_id UUID REFERENCES payroll_periods(id) ON DELETE CASCADE,
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
    
    -- Basic salary information
    basic_salary DECIMAL(15,2) NOT NULL,
    gross_salary DECIMAL(15,2) NOT NULL,
    net_salary DECIMAL(15,2) NOT NULL,
    
    -- Working days/hours
    working_days INTEGER DEFAULT 0,
    worked_days DECIMAL(5,2) DEFAULT 0,
    overtime_hours DECIMAL(5,2) DEFAULT 0,
    overtime_amount DECIMAL(15,2) DEFAULT 0,
    
    -- Allowances
    total_allowances DECIMAL(15,2) DEFAULT 0,
    allowances_breakdown JSONB DEFAULT '{}',
    
    -- Deductions
    total_deductions DECIMAL(15,2) DEFAULT 0,
    deductions_breakdown JSONB DEFAULT '{}',
    
    -- Statutory deductions (Zambian tax system)
    paye_tax DECIMAL(15,2) DEFAULT 0,
    napsa_employee DECIMAL(15,2) DEFAULT 0,
    napsa_employer DECIMAL(15,2) DEFAULT 0,
    nhima_employee DECIMAL(15,2) DEFAULT 0,
    nhima_employer DECIMAL(15,2) DEFAULT 0,
    
    -- Leave deductions
    unpaid_leave_days DECIMAL(5,2) DEFAULT 0,
    unpaid_leave_amount DECIMAL(15,2) DEFAULT 0,
    
    -- Status and metadata
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'calculated', 'approved', 'paid')),
    payment_method VARCHAR(20) DEFAULT 'bank_transfer',
    bank_reference VARCHAR(255),
    payslip_generated BOOLEAN DEFAULT false,
    payslip_url VARCHAR(500),
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(payroll_period_id, employee_id)
);

-- Zambian tax brackets configuration
CREATE TABLE tax_brackets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    year INTEGER NOT NULL,
    min_amount DECIMAL(15,2) NOT NULL,
    max_amount DECIMAL(15,2),
    tax_rate DECIMAL(5,4) NOT NULL, -- e.g., 0.25 for 25%
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- NAPSA contribution rates
CREATE TABLE napsa_rates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    year INTEGER NOT NULL,
    employee_rate DECIMAL(5,4) NOT NULL, -- e.g., 0.05 for 5%
    employer_rate DECIMAL(5,4) NOT NULL,
    min_salary DECIMAL(15,2),
    max_salary DECIMAL(15,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- NHIMA contribution rates
CREATE TABLE nhima_rates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    year INTEGER NOT NULL,
    employee_rate DECIMAL(5,4) NOT NULL,
    employer_rate DECIMAL(5,4) NOT NULL,
    min_salary DECIMAL(15,2),
    max_salary DECIMAL(15,2),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Audit log for tracking all changes
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    old_values JSONB,
    new_values JSONB,
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System settings per tenant
CREATE TABLE system_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category VARCHAR(100) NOT NULL,
    key VARCHAR(100) NOT NULL,
    value TEXT,
    description TEXT,
    data_type VARCHAR(20) DEFAULT 'string' CHECK (data_type IN ('string', 'number', 'boolean', 'json')),
    is_public BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(category, key)
);

-- Notifications table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSONB,
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMP,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================

-- Tenants indexes
CREATE INDEX idx_tenants_status ON tenants(status);
CREATE INDEX idx_tenants_slug ON tenants(slug);

-- Users indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_employee_id ON users(employee_id);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_active ON users(is_active);

-- Employees indexes
CREATE INDEX idx_employees_number ON employees(employee_number);
CREATE INDEX idx_employees_department ON employees(department_id);
CREATE INDEX idx_employees_status ON employees(employment_status);
CREATE INDEX idx_employees_hire_date ON employees(hire_date);
CREATE INDEX idx_employees_supervisor ON employees(supervisor_id);

-- Payroll indexes
CREATE INDEX idx_payroll_periods_dates ON payroll_periods(start_date, end_date);
CREATE INDEX idx_payroll_periods_status ON payroll_periods(status);
CREATE INDEX idx_payroll_records_period ON payroll_records(payroll_period_id);
CREATE INDEX idx_payroll_records_employee ON payroll_records(employee_id);

-- Leave indexes
CREATE INDEX idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX idx_leave_requests_dates ON leave_requests(start_date, end_date);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);

-- Time tracking indexes
CREATE INDEX idx_time_cards_employee_date ON time_cards(employee_id, date);
CREATE INDEX idx_time_cards_date ON time_cards(date);

-- Audit indexes
CREATE INDEX idx_audit_logs_table_record ON audit_logs(table_name, record_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

-- =============================================
-- TRIGGERS FOR AUDIT LOGGING
-- =============================================

-- Function to handle audit logging
CREATE OR REPLACE FUNCTION audit_trigger_function()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO audit_logs (table_name, record_id, action, old_values, user_id, ip_address)
        VALUES (TG_TABLE_NAME, OLD.id, TG_OP, row_to_json(OLD), 
                current_setting('app.current_user_id', true)::UUID,
                current_setting('app.current_ip', true)::INET);
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO audit_logs (table_name, record_id, action, old_values, new_values, user_id, ip_address)
        VALUES (TG_TABLE_NAME, NEW.id, TG_OP, row_to_json(OLD), row_to_json(NEW),
                current_setting('app.current_user_id', true)::UUID,
                current_setting('app.current_ip', true)::INET);
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO audit_logs (table_name, record_id, action, new_values, user_id, ip_address)
        VALUES (TG_TABLE_NAME, NEW.id, TG_OP, row_to_json(NEW),
                current_setting('app.current_user_id', true)::UUID,
                current_setting('app.current_ip', true)::INET);
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create audit triggers for key tables
CREATE TRIGGER employees_audit_trigger
    AFTER INSERT OR UPDATE OR DELETE ON employees
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER payroll_records_audit_trigger
    AFTER INSERT OR UPDATE OR DELETE ON payroll_records
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

CREATE TRIGGER leave_requests_audit_trigger
    AFTER INSERT OR UPDATE OR DELETE ON leave_requests
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();

-- =============================================
-- DEFAULT DATA
-- =============================================

-- Insert default Zambian tax brackets for 2024
INSERT INTO tax_brackets (year, min_amount, max_amount, tax_rate, is_active) VALUES
(2024, 0, 4200, 0.0, true),           -- Tax-free threshold
(2024, 4201, 4800, 0.25, true),       -- 25% rate
(2024, 4801, 8300, 0.30, true),       -- 30% rate
(2024, 8301, NULL, 0.35, true);       -- 35% rate (no upper limit)

-- Insert default NAPSA rates for 2024
INSERT INTO napsa_rates (year, employee_rate, employer_rate, is_active) VALUES
(2024, 0.05, 0.05, true); -- 5% employee, 5% employer

-- Insert default NHIMA rates for 2024
INSERT INTO nhima_rates (year, employee_rate, employer_rate, is_active) VALUES
(2024, 0.01, 0.01, true); -- 1% employee, 1% employer

-- Insert default leave types
INSERT INTO leave_types (name, description, annual_entitlement, is_paid, max_consecutive_days) VALUES
('Annual Leave', 'Annual vacation leave', 24, true, 21),
('Sick Leave', 'Medical sick leave', 12, true, 7),
('Maternity Leave', 'Maternity leave for mothers', 120, true, 120),
('Paternity Leave', 'Paternity leave for fathers', 10, true, 10),
('Compassionate Leave', 'Leave for family emergencies', 7, true, 7),
('Study Leave', 'Educational study leave', 10, false, 30);

-- Insert default allowance types
INSERT INTO allowance_types (name, description, is_taxable, is_pensionable) VALUES
('Housing Allowance', 'Monthly housing allowance', true, true),
('Transport Allowance', 'Monthly transport allowance', true, true),
('Medical Allowance', 'Monthly medical allowance', false, false),
('Lunch Allowance', 'Daily lunch allowance', true, true),
('Phone Allowance', 'Monthly phone allowance', true, true),
('Overtime', 'Overtime payment', true, true);

-- Insert default deduction types
INSERT INTO deduction_types (name, description, category) VALUES
('PAYE Tax', 'Pay As You Earn Tax', 'statutory'),
('NAPSA Employee', 'NAPSA Employee Contribution', 'statutory'),
('NHIMA Employee', 'NHIMA Employee Contribution', 'statutory'),
('Loan Repayment', 'Employee loan repayment', 'loan'),
('Salary Advance', 'Salary advance repayment', 'advance'),
('Union Dues', 'Trade union membership fees', 'voluntary'),
('Life Insurance', 'Group life insurance premium', 'voluntary');

-- Insert default departments
INSERT INTO departments (name, description) VALUES
('Human Resources', 'HR department managing employee relations'),
('Finance', 'Finance and accounting department'),
('Information Technology', 'IT support and development'),
('Sales', 'Sales and business development'),
('Operations', 'Operations and logistics'),
('Marketing', 'Marketing and communications');

-- Insert system settings
INSERT INTO system_settings (category, key, value, description, data_type) VALUES
('payroll', 'default_currency', 'ZMW', 'Default currency for payroll calculations', 'string'),
('payroll', 'working_days_per_month', '22', 'Default working days per month', 'number'),
('payroll', 'overtime_rate_multiplier', '1.5', 'Overtime rate multiplier', 'number'),
('tax', 'paye_tax_free_amount', '4200', 'PAYE tax-free amount per month', 'number'),
('leave', 'max_annual_leave_days', '24', 'Maximum annual leave days', 'number'),
('system', 'company_name', 'Rapsody Payroll System', 'Company name for branding', 'string'),
('notifications', 'payroll_reminder_days', '3', 'Days before payroll processing to send reminders', 'number');
