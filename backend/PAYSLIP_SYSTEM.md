# Rapsody Payroll System - Payslip PDF Management

## Overview

The Rapsody Payroll System now includes a comprehensive payslip PDF management system that allows users to:

- **Generate professional PDF payslips** for individual employees or entire payroll runs
- **View and download** payslips securely with role-based access control
- **Email payslips** directly to employees with customizable templates
- **Bulk operations** for generating and emailing multiple payslips
- **Archive management** with ZIP downloads and automatic cleanup

## Key Features

### 🔐 **Security & Access Control**
- Role-based permissions (Admin, HR Manager, Payroll Officer, Employee)
- Employees can only access their own payslips
- Secure file storage with tenant isolation
- Audit logging for all operations

### 📄 **PDF Generation**
- Professional payslip layout with company branding
- Support for multiple templates (Default, Compact)
- Enhanced formatting with proper typography and colors
- Automatic generation on first view
- Regeneration capabilities for authorized users

### 📧 **Email Integration**
- HTML email templates with payslip summary
- PDF attachment with secure delivery
- Batch emailing for entire payroll runs
- SMTP configuration support
- Email delivery tracking

### 📦 **Batch Operations**
- Generate PDFs for all employees in a payroll run
- Create ZIP archives of all payslips
- Progress tracking for long-running operations
- Error handling with detailed reporting

### 🧹 **Storage Management**
- Automatic file cleanup for old payslips
- Configurable retention periods
- Storage usage monitoring
- Efficient file organization by tenant/run

## API Endpoints

### Individual Payslip Operations

```http
GET    /api/payslips/:id              # Get payslip details
GET    /api/payslips/:id/pdf          # View/download payslip PDF
POST   /api/payslips/:id/generate     # Generate payslip PDF
POST   /api/payslips/:id/email        # Email payslip to employee
DELETE /api/payslips/:id/pdf          # Delete payslip PDF
```

### Payroll Run Batch Operations

```http
GET  /api/payslips/runs/:runId/payslips           # List payslips in run
POST /api/payslips/runs/:runId/payslips/generate  # Generate all PDFs
POST /api/payslips/runs/:runId/payslips/email     # Email all payslips
GET  /api/payslips/runs/:runId/payslips/archive   # Download ZIP archive
GET  /api/payslips/runs/:runId/payslips/status    # Get generation status
```

### Admin Operations

```http
POST /api/payslips/admin/cleanup      # Cleanup old payslip files
```

## Usage Examples

### Generate and Email Individual Payslip

```javascript
// Generate payslip PDF
const pdfResult = await fetch('/api/payslips/123/generate', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({ template: 'default' })
});

// Email to employee
const emailResult = await fetch('/api/payslips/123/email', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({
    subject: 'Your March 2024 Payslip',
    template: 'default'
  })
});
```

### Bulk Operations for Payroll Run

```javascript
// Generate all payslips for a run
const generateResult = await fetch('/api/payslips/runs/run-456/payslips/generate', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({ template: 'default' })
});

// Email all payslips
const emailResult = await fetch('/api/payslips/runs/run-456/payslips/email', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({
    subject: 'Your March 2024 Payslip - {{company_name}}',
    template: 'default'
  })
});

// Download ZIP archive
window.open('/api/payslips/runs/run-456/payslips/archive?template=default');
```

## Configuration

### Environment Variables

```bash
# SMTP Configuration for email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=true
SMTP_USER=payroll@company.com
SMTP_PASS=your-smtp-password
SMTP_FROM="Company Payroll" <payroll@company.com>

# PDF Storage (optional)
PAYSLIP_STORAGE_PATH=/app/storage/payslips
PAYSLIP_CLEANUP_DAYS=90
```

### Templates

Templates are stored in `src/templates/payslips/` and can be customized:

- **default.json** - Standard professional layout
- **compact.json** - Condensed layout for minimal space
- **custom.json** - Add your own custom templates

## File Structure

```
backend/
├── src/
│   ├── controllers/
│   │   └── payslipController.js     # Main payslip operations
│   ├── services/
│   │   └── payslipPdfService.js     # PDF generation and management
│   ├── routes/
│   │   └── payslip.js               # API routes
│   └── templates/
│       └── payslips/                # PDF templates
├── storage/
│   └── payslips/                    # Generated PDF files
│       └── {tenant-id}/
│           └── {run-id}/
│               └── {payslip-id}.pdf
└── __tests__/
    └── services/
        └── payslipPdfService.test.js # Comprehensive test suite
```

## Security Considerations

1. **Access Control**: Only authorized users can view/generate payslips
2. **Tenant Isolation**: Files are stored separately per tenant
3. **Secure Storage**: PDFs are stored outside web root
4. **Audit Trail**: All operations are logged
5. **Data Privacy**: Employee emails are handled securely
6. **File Cleanup**: Automatic removal of old files

## Performance Considerations

1. **Lazy Generation**: PDFs generated only when needed
2. **Batch Processing**: Efficient handling of multiple payslips
3. **File Caching**: Generated PDFs are cached for reuse
4. **Background Jobs**: Large operations can be queued
5. **Storage Limits**: Automatic cleanup prevents disk overflow

## Error Handling

The system includes comprehensive error handling:

- **Database Errors**: Graceful handling of connection issues
- **File System Errors**: Proper error messages for storage issues
- **Email Errors**: Detailed reporting of delivery failures
- **PDF Generation Errors**: Individual failures don't stop batch operations
- **Access Denied**: Clear messaging for permission issues

## Testing

Run the comprehensive test suite:

```bash
npm test -- --testPathPattern=payslipPdfService.test.js
```

The test suite covers:
- PDF generation for individual and batch operations
- Email functionality with mocked SMTP
- File management and cleanup
- Error handling scenarios
- Access control validation

## Integration with Existing System

The payslip system integrates seamlessly with:

- **PayrollRun models**: Automatic payslip association
- **Employee management**: Access control and email integration  
- **Tenant system**: Multi-tenant file isolation
- **Authentication**: JWT-based security
- **Audit logging**: Full operation tracking

## Future Enhancements

Potential future improvements:

- **Custom template builder UI**
- **Digital signatures on payslips**
- **Multiple language support**
- **Advanced analytics and reporting**
- **Cloud storage integration (AWS S3, etc.)**
- **Mobile-optimized payslip viewing**
