# Rapsody Payroll System

A comprehensive multi-tenant Zambian payroll system designed for commercial licensing to multiple companies.

## 🌟 Features

### Multi-Tenant Architecture
- Secure tenant isolation with separate databases per client
- Complete data separation between tenants
- Tenant onboarding and management functionality
- Tenant-specific branding capabilities

### Employee License Management
- Strict employee count limits based on purchased licenses
- Automatic payroll processing blocks if employee count exceeds licensed amount
- Clear warnings when approaching license limits
- License upgrade notifications and pathways

### Zambian Tax Calculations
- **PAYE (Pay As You Earn)**: Progressive tax rates according to Zambian tax brackets
- **NAPSA (National Pension Scheme Authority)**: Employee and employer contributions
- **NHIMA (National Health Insurance Management Authority)**: Health insurance contributions
- Full compliance with current Zambian tax regulations

### Comprehensive Payroll Features
- **Employee Management**: Full employee profiles with personal and employment details
- **Salary Structure**: Basic salary, allowances (housing, transport, medical, etc.)
- **Deductions**: Loans, advances, insurance, union dues, disciplinary deductions
- **Leave Management**: Annual leave, sick leave, maternity/paternity leave calculations
- **Time Card Integration**: Clock in/out functionality with overtime calculations
- **Payslip Generation**: Professional payslips with all statutory deductions

## 🏗️ Technical Architecture

### Backend
- **Framework**: Node.js with Express.js
- **Database**: PostgreSQL with proper indexing
- **Authentication**: JWT-based with 2FA support
- **Authorization**: Role-based access control (Admin, HR, Payroll Officer, Employee)
- **API**: RESTful API for potential mobile app integration

### Frontend
- **Framework**: React.js
- **Design**: Mobile-responsive design
- **Features**: 
  - Clean, intuitive dashboard with key metrics
  - Employee self-service portal
  - Bulk employee import/export via CSV
  - Comprehensive report generation

### Security & Compliance
- Strong authentication with 2FA
- Encrypted sensitive data (salaries, personal information)
- Regular automated backups
- GDPR-style data protection compliance
- Session management with automatic logouts
- Comprehensive audit trails

## 📊 Reporting Capabilities

- Monthly payroll summaries
- Tax submission reports for ZRA (Zambia Revenue Authority)
- NAPSA and NHIMA contribution reports
- Employee cost analysis
- Leave utilization reports
- Bank file generation for salary transfers

## 🚀 Getting Started

### Prerequisites
- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- npm or yarn

### Installation
```bash
# Clone the repository
git clone <repository-url>
cd rapsody-payroll-system

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install

# Set up database
cd ../database
# Run setup scripts (to be created)
```

### Configuration
1. Copy `.env.example` to `.env` in both backend and frontend directories
2. Configure database connection settings
3. Set up JWT secrets and other environment variables
4. Configure Zambian tax rates and brackets

## 📁 Project Structure

```
rapsody-payroll-system/
├── backend/                # Node.js/Express API
│   ├── src/
│   │   ├── controllers/    # Route controllers
│   │   ├── models/        # Database models
│   │   ├── middleware/    # Custom middleware
│   │   ├── services/      # Business logic
│   │   ├── utils/         # Utility functions
│   │   └── routes/        # API routes
│   ├── tests/             # Backend tests
│   └── package.json
├── frontend/              # React.js application
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API services
│   │   ├── utils/        # Utility functions
│   │   └── styles/       # CSS/SCSS files
│   ├── public/           # Static assets
│   └── package.json
├── database/             # Database schema and migrations
│   ├── migrations/       # Database migrations
│   ├── seeds/           # Sample data
│   └── schema.sql       # Database schema
└── docs/                # Documentation
    ├── api/             # API documentation
    ├── user-manual/     # User guides
    └── admin-guide/     # Administrator guides
```

## 🔒 License Enforcement Logic

```javascript
if (active_employees > licensed_employees) {
    blockPayrollProcessing();
    displayUpgradeLicenseMessage();
    sendNotificationToAdmin();
}
```

## 🧭 Payroll API Quick Guide

Endpoints (tenant-protected; send X-Tenant-ID and Authorization: Bearer <token>):
- POST /api/payroll/run — Run payroll synchronously
- POST /api/payroll/run/async — Queue an asynchronous run
- GET /api/payroll/runs — List runs (filters: year, month, status; pagination: page, pageSize)
- GET /api/payroll/runs/:id — Run details
- POST /api/payroll/runs/:id/submit — Submit for approval
- POST /api/payroll/runs/:id/approve — Approve (HR Manager/Admin only)
- POST /api/payroll/runs/:id/reject — Reject (HR Manager/Admin only)
- POST /api/payroll/runs/:id/finalize — Finalize (HR Manager/Admin only)
- GET  /api/payroll/runs/:id/export/{bank|statutory|gl}.csv — Server-side CSV exports (format, delimiter, ref, validateAccounts query params)
- GET/POST/PUT/DELETE /api/payroll/export-profiles — Manage tenant export profiles (HR Manager/Admin for write)

UI shortcuts:
- /payroll/export-profiles — Manage export profiles and preview sample exports
- /payroll/runs/:id — Server exports with profile selection in the run details page

RBAC:
- Payroll Officer: can create runs, submit for approval
- HR Manager/Admin: can approve, reject, finalize; can create runs that immediately finalize only if workflow_status is approved

Examples (PowerShell syntax):

Run payroll (draft, no finalize):

```bash
curl -X POST "$env:API_BASE/api/payroll/run" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" ^
  -H "Content-Type: application/json" ^
  -d '{"year":2025,"month":8,"options":{"finalize":false}}'
```

Finalize (after approval):

```bash
curl -X POST "$env:API_BASE/api/payroll/runs/{{RUN_ID}}/finalize" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}"
```

Async queue:

```bash
curl -X POST "$env:API_BASE/api/payroll/run/async" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" ^
  -H "Content-Type: application/json" ^
  -d '{"year":2025,"month":8,"options":{"finalize":false}}'
```

Export bank CSV:

```bash
curl -L "$env:API_BASE/api/payroll/runs/{{RUN_ID}}/export/bank.csv" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" -o bank.csv
```

## 📈 Success Criteria

- ✅ Accurate calculation of all Zambian statutory deductions
- ✅ License enforcement prevents overuse
- ✅ Multi-tenant architecture maintains complete data isolation
- ✅ User-friendly interface requiring minimal training
- ✅ System handles at least 1000 employees per tenant efficiently
- ✅ Passes security audit requirements

## 🤝 Contributing

Please read our contributing guidelines before submitting pull requests.

## 📄 License

This project is licensed under [License Type] - see the LICENSE file for details.

## 🆘 Support

For support and questions, please contact [support email/contact information].

---

**Rapsody Payroll System** - Empowering Zambian businesses with reliable, compliant payroll management.
