# Rapsody Payroll System API Documentation

## Overview

The Rapsody Payroll System API provides a comprehensive RESTful interface for managing multi-tenant Zambian payroll operations. This API handles employee management, payroll processing, tax calculations, and compliance reporting according to Zambian tax regulations.

## Base URL

```
Production: https://api.yourdomain.com
Development: http://localhost:3001
```

## Authentication

The API uses JWT (JSON Web Token) based authentication with support for two-factor authentication (2FA).

### Login

```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "userpassword",
  "tenantId": "demo_company",
  "twoFactorToken": "123456"
}
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "role": "hr_manager",
      "tenantId": "demo_company"
    },
    "tokens": {
      "accessToken": "jwt_token_here",
      "refreshToken": "refresh_token_here",
      "expiresIn": 86400
    }
  }
}
```

### Authentication Headers

All authenticated requests must include:

```http
Authorization: Bearer <jwt_token>
X-Tenant-ID: <tenant_id>
```

## Core Endpoints

### Employee Management

#### Get All Employees
```http
GET /api/employees?page=1&limit=10&search=john&department=hr
```

#### Create Employee
```http
POST /api/employees
```

#### Get Employee by ID
```http
GET /api/employees/{id}
```

#### Update Employee
```http
PUT /api/employees/{id}
```

#### Delete Employee
```http
DELETE /api/employees/{id}
```

### Payroll Processing

#### Calculate Payroll
```http
POST /api/payroll/calculate
```

#### Get Payroll Periods
```http
GET /api/payroll/periods
```

#### Generate Payslips
```http
POST /api/payroll/payslips/generate
```

### Tax Calculations

#### Calculate PAYE
```http
POST /api/tax/paye/calculate
```

#### Calculate NAPSA
```http
POST /api/tax/napsa/calculate
```

#### Calculate NHIMA
```http
POST /api/tax/nhima/calculate
```

### License Management

#### Check License Status
```http
GET /api/license/status
```

#### Get Usage Statistics
```http
GET /api/license/usage
```

## Error Handling

The API uses standard HTTP status codes and returns error responses in the following format:

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

## Rate Limiting

The API implements rate limiting:
- Development: 1000 requests per 15-minute window
- Production: 100 requests per 15-minute window

## Webhooks

Available webhook events:
- `payroll.calculated`
- `employee.created`
- `license.limit_reached`

## SDK and Libraries

Official SDKs are available for:
- JavaScript/Node.js
- Python
- PHP

## Version Information

- **API Version**: v1
- **Documentation Version**: 1.0.0
- **Last Updated**: September 2025

---

For detailed endpoint documentation, please refer to the OpenAPI specification file: `openapi.yaml`
