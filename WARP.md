# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## System Overview

The Rapsody Payroll System is a comprehensive multi-tenant Zambian payroll management system built with Node.js/Express.js backend and designed for commercial SaaS deployment. The system handles complex Zambian tax calculations (PAYE, NAPSA, NHIMA) with strict licensing controls and enterprise-grade security.

## Architecture

### Multi-Tenant Design
- **Main Database**: Contains tenant metadata, licensing, and system-wide settings
- **Tenant Databases**: Each client gets isolated database (`rapsody_payroll_{tenant_id}`)
- **Tenant Middleware**: Routes requests to appropriate tenant database based on JWT, subdomain, or header
- **License Enforcement**: Strict employee count limits per tenant with automatic blocking

### Core Components
- **Tax Calculation Engine** (`src/services/taxCalculationService.js`): Handles Zambian statutory deductions with precise decimal arithmetic
- **License Service** (`src/services/licenseService.js`): Enforces employee limits and provides upgrade recommendations
- **Tenant Middleware** (`src/middleware/tenantMiddleware.js`): Multi-tenant request routing and isolation
- **Error Handler** (`src/middleware/errorHandler.js`): Centralized error handling with audit logging

## Development Commands

### Backend Development
```bash
# Navigate to backend directory first
cd backend

# Install dependencies
npm install

# Development with auto-reload
npm run dev

# Run tests
npm test
npm run test:watch
npm run test:coverage

# Database operations
npm run migrate:up
npm run migrate:down
npm run seed

# Code quality
npm run lint

# Generate API documentation
npm run docs
```

### Database Management

Multi-tenant schema is applied using Knex migrations. In development and test, the API can auto-run migrations per-tenant on first access. In production, prefer running migrations explicitly.

- Per-tenant auto-migrations on access: controlled by MIGRATE_TENANT_ON_ACCESS env (default true in dev/test)
- Migration directories: backend/database/migrations

```bash
# From backend directory
# Apply migrations to the main DB configured in .env
npm run migrate:up

# Rollback last batch
npm run migrate:down

# Apply migrations to a specific tenant database
# Example: TENANT_ID=acme npm run migrate:tenant
```

### Testing Individual Components
```bash
# Run specific test files
npm test -- --testPathPattern=taxCalculation
npm test -- --testPathPattern=license

# Test with specific tenant
NODE_ENV=test npm test
```

## Key Configuration

### Environment Setup
The system requires extensive environment configuration. Copy `.env.example` to `.env` and configure:
- Database credentials (PostgreSQL 12+)
- JWT secrets (minimum 64 characters)
- SMTP settings for notifications
- Zambian tax rates (PAYE, NAPSA, NHIMA)
- License limits and thresholds

### Multi-Tenant Database Structure
Each tenant gets its own PostgreSQL database with identical schema. The tenant middleware automatically routes requests to the correct database based on tenant identification.

## Critical Business Logic

### Zambian Tax Calculations
Located in `src/services/taxCalculationService.js`:
- **PAYE**: Progressive tax brackets with configurable rates per year
- **NAPSA**: Employee (5%) and employer (5%) pension contributions
- **NHIMA**: Health insurance contributions with salary limits
- Uses `Decimal.js` for precise financial calculations
- All rates are database-configurable per tax year

### License Enforcement
Located in `src/services/licenseService.js`:
- Blocks payroll processing if employee count exceeds licensed amount
- Provides warnings at 80% usage threshold
- AI-powered growth analysis and upgrade recommendations
- Automatic notifications to administrators
- Real-time usage statistics and projections

### Security Architecture
- JWT-based authentication with 2FA support planned
- Role-based access control (admin, hr_manager, payroll_officer, supervisor, employee)
- Comprehensive audit logging with Winston
- Rate limiting and security headers via Helmet
- Tenant isolation with database-level separation

## Database Schema Highlights

### Tenant Management (Main Database)
- `tenants`: Company information and subscription details
- `tenant_licenses`: License limits and usage tracking
- `tenant_users`: System administrators per tenant

### Employee Management (Tenant Database)  
- `employees`: Complete employee profiles with Zambian-specific fields (NRC, TPIN, NAPSA, NHIMA numbers)
- `employee_allowances` & `employee_deductions`: Flexible salary components
- `payroll_periods` & `payroll_items`: Payroll processing history
- `leave_entitlements` & `leave_applications`: Leave management

### Tax Configuration
- `tax_brackets`: PAYE tax brackets per year
- `napsa_rates` & `nhima_rates`: Statutory contribution rates
- Database-driven tax configuration allows for annual updates

## Common Development Patterns

### Service Layer Pattern
Services handle business logic and are instantiated with database connections:
```javascript
const taxService = new ZambianTaxCalculationService(tenantDb);
const licenseService = new LicenseService(mainDb, tenantDb, tenantId);
```

### Error Handling
Use custom error classes with proper HTTP status codes:
```javascript
throw new LicenseLimitError('Cannot add more employees');
throw new ValidationError('Invalid data', validationErrors);
```

### Tenant Context
All tenant-specific operations require tenant context:
```javascript
// Middleware automatically adds to req object
req.tenantId // Tenant identifier
req.tenantDb // Tenant database connection  
req.tenant   // Tenant metadata
```

### Audit Logging
Log all significant operations for compliance:
```javascript
auditLog('EMPLOYEE_CREATED', user, 'employee', { employeeId, details });
securityLog('UNAUTHORIZED_ACCESS', user, { severity: 'high' });
```

## Testing Strategy

The system uses Jest with:
- Unit tests for business logic (tax calculations, license enforcement)
- Integration tests for API endpoints
- Database transaction rollback for test isolation
- Coverage threshold: 80% across branches, functions, lines, statements

## Production Considerations

### Performance
- Connection pooling for tenant databases
- Efficient tenant middleware with caching
- Proper indexing on frequently queried fields
- Query optimization for large employee datasets

### Security
- Environment-specific JWT secrets
- Database SSL in production
- Comprehensive audit trails
- Rate limiting and DDoS protection

### Monitoring
- Winston logging with multiple transports
- Performance logging for slow operations
- Security event logging
- Database connection monitoring

## API Structure

Routes are organized by feature with tenant middleware:
- `/api/auth` - Authentication (no tenant middleware)
- `/api/tenant` - Tenant management (no tenant middleware)
- `/api/employees` - Employee CRUD (with tenant middleware)
- `/api/payroll` - Payroll processing (with tenant middleware)
- `/api/reports` - Reporting and exports (with tenant middleware)
- `/api/license` - License management (with tenant middleware)

## Payroll Runs & Approvals

- Endpoints under /api/payroll support synchronous and asynchronous payroll runs
- Idempotency enforced: a finalized run uniquely per period; duplicates blocked
- Approvals workflow: draft/pending_approval/approved/rejected
- Finalization gated: requires approved workflow_status
- RBAC tightened: Approve/Reject/Finalize restricted to HR Manager or Admin; submit allowed for Payroll Officer, HR Manager, Admin
- Server-side exports: /api/payroll/runs/:id/export/{bank|statutory|gl}.csv

Env toggles:
- MIGRATE_TENANT_ON_ACCESS=true (dev/test) to run tenant migrations automatically on access

## Zambian Compliance Features

The system is specifically designed for Zambian payroll requirements:
- NRC (National Registration Card) validation
- TPIN (Tax Payer Identification Number) support
- Zambian address formats and provinces
- ZRA (Zambia Revenue Authority) report formats
- Bank file generation for local banks
- Multi-currency support with ZMW as default

## Development Status

**Current State**: Foundation complete with robust architecture
**Remaining Work**: Authentication implementation, complete CRUD operations, frontend development

The system architecture supports enterprise-scale deployments with hundreds of tenants and thousands of employees per tenant.
