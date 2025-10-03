/**
 * Rapsody Payroll System - Backend Server
 * Multi-tenant Zambian payroll management system
 *
 * @author Rapsody Systems
 * @version 1.0.0
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Model } = require('objection');
const { db } = require('./config/database');
const logger = require('./utils/logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { tenantMiddleware } = require('./middleware/tenantMiddleware');

// Routes
const authRoutes = require('./routes/auth');
const tenantRoutes = require('./routes/tenant');
const employeeRoutes = require('./routes/employee');
const payrollRoutes = require('./routes/payroll');
const reportRoutes = require('./routes/report');
const licenseRoutes = require('./routes/license');
const taxRoutes = require('./routes/tax');
const leaveRoutes = require('./routes/leave');
const timecardRoutes = require('./routes/timecard');
const dashboardRoutes = require('./routes/dashboard');
const departmentRoutes = require('./routes/department');
const positionRoutes = require('./routes/position');
const jobsRoutes = require('./routes/jobs');
const exportProfilesRoutes = require('./routes/exportProfiles');
const payrollAdjustmentsRoutes = require('./routes/payrollAdjustments');
const adjustmentTemplatesRoutes = require('./routes/adjustmentTemplates');
const employeeAdjustmentOverridesRoutes = require('./routes/employeeAdjustmentOverrides');
const payslipRoutes = require('./routes/payslip');
const userRoutes = require('./routes/user');

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Objection.js with Knex
Model.knex(db);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Limit each IP
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression
app.use(compression());

// Logging
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    service: 'Rapsody Payroll System API',
    version: '1.0.0',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/tenant', tenantRoutes);

// Protected routes with tenant middleware
app.use('/api/employees', tenantMiddleware, employeeRoutes);
app.use('/api/payroll', tenantMiddleware, payrollRoutes);
app.use('/api/reports', tenantMiddleware, reportRoutes);
app.use('/api/license', tenantMiddleware, licenseRoutes);
app.use('/api/tax', tenantMiddleware, taxRoutes);
app.use('/api/leave', tenantMiddleware, leaveRoutes);
app.use('/api/timecard', tenantMiddleware, timecardRoutes);
app.use('/api/dashboard', tenantMiddleware, dashboardRoutes);
app.use('/api/departments', tenantMiddleware, departmentRoutes);
app.use('/api/positions', tenantMiddleware, positionRoutes);
app.use('/api/jobs', tenantMiddleware, jobsRoutes);
app.use('/api/users', tenantMiddleware, userRoutes);
app.use('/api/payslips', tenantMiddleware, payslipRoutes);
app.use('/api/payroll', exportProfilesRoutes);
app.use('/api/payroll', payrollAdjustmentsRoutes);
app.use('/api/payroll', adjustmentTemplatesRoutes);
app.use('/api/payroll', employeeAdjustmentOverridesRoutes);

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

// Graceful shutdown
const server = app.listen(PORT, () => {
  logger.info(`🚀 Rapsody Payroll System API running on port ${PORT}`);
  logger.info(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`🗄️  Database: ${process.env.DB_NAME || 'rapsody_payroll'}`);
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  logger.info('🔄 SIGTERM received, shutting down gracefully...');
  server.close(() => {
    logger.info('✅ Server closed');
    db.destroy(() => {
      logger.info('🗄️  Database connection closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  logger.info('🔄 SIGINT received, shutting down gracefully...');
  server.close(() => {
    logger.info('✅ Server closed');
    db.destroy(() => {
      logger.info('🗄️  Database connection closed');
      process.exit(0);
    });
  });
});

// Unhandled promise rejection handler
process.on('unhandledRejection', (err) => {
  logger.error('🚨 Unhandled Promise Rejection:', err);
  server.close(() => {
    process.exit(1);
  });
});

module.exports = app;
