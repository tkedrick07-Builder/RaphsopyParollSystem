# Rapsody Payroll System - Deployment Guide

## Table of Contents
1. [System Requirements](#system-requirements)
2. [Installation](#installation)
3. [Configuration](#configuration)
4. [Database Setup](#database-setup)
5. [Deployment](#deployment)
6. [Security Considerations](#security-considerations)
7. [Monitoring and Maintenance](#monitoring-and-maintenance)
8. [Troubleshooting](#troubleshooting)

## System Requirements

### Minimum Requirements
- **Operating System**: Linux (Ubuntu 20.04 LTS), Windows Server 2019, or macOS 10.15+
- **Node.js**: Version 16.0 or higher
- **PostgreSQL**: Version 12.0 or higher
- **RAM**: 4 GB minimum, 8 GB recommended
- **Storage**: 50 GB minimum, SSD recommended
- **Network**: Stable internet connection for external integrations

### Production Requirements
- **Operating System**: Linux (Ubuntu 22.04 LTS) - Recommended
- **Node.js**: Version 18 LTS
- **PostgreSQL**: Version 14 or higher with replication setup
- **RAM**: 16 GB minimum, 32 GB recommended
- **Storage**: 200 GB minimum on SSD, with automated backup storage
- **CPU**: 4 cores minimum, 8 cores recommended
- **Load Balancer**: Nginx or Apache with SSL termination
- **Monitoring**: Prometheus, Grafana, or equivalent

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd rapsody-payroll-system
```

### 2. Backend Installation

```bash
cd backend
npm install

# Install global dependencies (if needed)
npm install -g pm2 knex
```

### 3. Frontend Installation

```bash
cd ../frontend
npm install
```

### 4. Install PostgreSQL

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

#### Windows
Download and install from [PostgreSQL official website](https://www.postgresql.org/download/)

#### macOS
```bash
brew install postgresql
brew services start postgresql
```

## Configuration

### 1. Environment Configuration

Create environment files from templates:

```bash
# Backend environment
cd backend
cp .env.example .env
```

Edit `.env` file with your settings:

```env
# Server Configuration
NODE_ENV=production
PORT=3001
FRONTEND_URL=https://yourdomain.com

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=rapsody_user
DB_PASSWORD=secure_password_here
DB_NAME=rapsody_payroll_production
DB_SSL=true

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-minimum-64-characters-long
JWT_EXPIRES_IN=24h
JWT_REFRESH_EXPIRES_IN=7d

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@domain.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@yourdomain.com

# Security Configuration
BCRYPT_ROUNDS=12
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100

# License Configuration
DEFAULT_LICENSE_LIMIT=50
LICENSE_WARNING_THRESHOLD=0.8

# Backup Configuration
BACKUP_ENABLED=true
BACKUP_SCHEDULE=0 2 * * *
BACKUP_RETENTION_DAYS=30
```

### 2. Frontend Configuration

Create frontend environment file:

```bash
cd ../frontend
cat > .env.production << EOF
REACT_APP_API_URL=https://api.yourdomain.com
REACT_APP_ENVIRONMENT=production
EOF
```

## Database Setup

### 1. Create Database User

```sql
-- Connect to PostgreSQL as superuser
sudo -u postgres psql

-- Create user and database
CREATE USER rapsody_user WITH PASSWORD 'secure_password_here';
CREATE DATABASE rapsody_payroll_production OWNER rapsody_user;

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE rapsody_payroll_production TO rapsody_user;
ALTER USER rapsody_user CREATEDB; -- For creating tenant databases

-- Exit PostgreSQL
\q
```

### 2. Initialize Database Schema

```bash
cd database

# Run the main schema
psql -h localhost -U rapsody_user -d rapsody_payroll_production -f schema.sql

# Or use Knex migrations (recommended)
cd ../backend
npm run migrate:up
```

### 3. Seed Initial Data

```bash
npm run seed
```

### 4. Create Initial Tenant (Example)

```sql
-- Connect to main database
psql -h localhost -U rapsody_user -d rapsody_payroll_production

-- Insert initial tenant
INSERT INTO tenants (
  id, name, slug, email, phone, 
  max_employees, subscription_plan, status
) VALUES (
  'demo_company', 
  'Demo Company Ltd', 
  'demo-company', 
  'admin@democompany.zm', 
  '+260971234567',
  100, 
  'professional', 
  'active'
);

-- Insert employee license
INSERT INTO tenant_licenses (
  tenant_id, license_type, limit_value, 
  expires_at, is_active
) VALUES (
  'demo_company', 
  'employee_count', 
  100,
  '2025-12-31 23:59:59',
  true
);

-- Create tenant database
CREATE DATABASE rapsody_payroll_demo_company OWNER rapsody_user;

-- Exit and initialize tenant database
\q

# Initialize tenant database with schema
psql -h localhost -U rapsody_user -d rapsody_payroll_demo_company -f schema.sql
```

## Deployment

### Option 1: Production Deployment with PM2 (Recommended)

#### 1. Build Frontend

```bash
cd frontend
npm run build
```

#### 2. Configure Nginx

Create Nginx configuration:

```nginx
# /etc/nginx/sites-available/rapsody-payroll
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;

    ssl_certificate /path/to/your/certificate.crt;
    ssl_certificate_key /path/to/your/private.key;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    # Frontend (React app)
    location / {
        root /path/to/rapsody-payroll-system/frontend/build;
        index index.html index.htm;
        try_files $uri $uri/ /index.html;
        
        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # API routes
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check
    location /health {
        proxy_pass http://localhost:3001/health;
        access_log off;
    }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/rapsody-payroll /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 3. Configure PM2

Create PM2 ecosystem file:

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'rapsody-payroll-api',
    script: 'src/server.js',
    cwd: '/path/to/rapsody-payroll-system/backend',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    },
    error_file: '/var/log/rapsody/api-error.log',
    out_file: '/var/log/rapsody/api-out.log',
    log_file: '/var/log/rapsody/api-combined.log',
    merge_logs: true,
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024'
  }]
};
```

Start the application:

```bash
# Create log directory
sudo mkdir -p /var/log/rapsody
sudo chown $USER:$USER /var/log/rapsody

# Start with PM2
cd backend
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Option 2: Docker Deployment

#### 1. Create Dockerfiles

Backend Dockerfile:

```dockerfile
# backend/Dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

COPY . .

EXPOSE 3001

USER node

CMD ["npm", "start"]
```

Frontend Dockerfile:

```dockerfile
# frontend/Dockerfile
FROM node:18-alpine as build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/build /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

#### 2. Docker Compose

```yaml
# docker-compose.production.yml
version: '3.8'

services:
  postgres:
    image: postgres:14-alpine
    environment:
      POSTGRES_DB: rapsody_payroll_production
      POSTGRES_USER: rapsody_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/schema.sql:/docker-entrypoint-initdb.d/init.sql
    restart: unless-stopped
    networks:
      - rapsody_network

  backend:
    build: ./backend
    environment:
      NODE_ENV: production
      DB_HOST: postgres
      DB_USER: rapsody_user
      DB_PASSWORD: ${DB_PASSWORD}
      DB_NAME: rapsody_payroll_production
    depends_on:
      - postgres
    restart: unless-stopped
    networks:
      - rapsody_network

  frontend:
    build: ./frontend
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - backend
    restart: unless-stopped
    networks:
      - rapsody_network

volumes:
  postgres_data:

networks:
  rapsody_network:
    driver: bridge
```

Deploy with Docker:

```bash
docker-compose -f docker-compose.production.yml up -d
```

## Security Considerations

### 1. SSL/TLS Configuration

- Use Let's Encrypt for free SSL certificates
- Configure strong SSL ciphers
- Enable HSTS headers
- Disable weak protocols (SSLv3, TLSv1.0, TLSv1.1)

### 2. Database Security

```sql
-- Create read-only user for reporting
CREATE USER rapsody_readonly WITH PASSWORD 'readonly_password';
GRANT CONNECT ON DATABASE rapsody_payroll_production TO rapsody_readonly;
GRANT USAGE ON SCHEMA public TO rapsody_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO rapsody_readonly;

-- Ensure proper permissions
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM public;
```

### 3. Firewall Configuration

```bash
# Ubuntu UFW configuration
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable
```

### 4. Application Security

- Keep dependencies updated
- Use environment variables for secrets
- Implement rate limiting
- Enable CORS only for trusted domains
- Regular security audits

## Monitoring and Maintenance

### 1. Application Monitoring

Monitor key metrics:
- CPU and memory usage
- Database connections
- Response times
- Error rates
- License usage

### 2. Database Monitoring

```sql
-- Monitor database size
SELECT schemaname, tablename, 
       pg_total_relation_size(schemaname||'.'||tablename) as size
FROM pg_tables 
WHERE schemaname NOT IN ('information_schema', 'pg_catalog')
ORDER BY size DESC;

-- Monitor active connections
SELECT count(*) as active_connections,
       usename, application_name
FROM pg_stat_activity 
WHERE state = 'active'
GROUP BY usename, application_name;
```

### 3. Backup Strategy

```bash
#!/bin/bash
# backup.sh - Database backup script

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backup/rapsody"
DB_NAME="rapsody_payroll_production"

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup main database
pg_dump -h localhost -U rapsody_user -d $DB_NAME > $BACKUP_DIR/main_${DATE}.sql

# Backup tenant databases
for tenant in $(psql -h localhost -U rapsody_user -d $DB_NAME -t -c "SELECT id FROM tenants WHERE status = 'active'"); do
    tenant=$(echo $tenant | tr -d ' ')
    pg_dump -h localhost -U rapsody_user -d "rapsody_payroll_${tenant}" > $BACKUP_DIR/tenant_${tenant}_${DATE}.sql
done

# Compress backups
gzip $BACKUP_DIR/*_${DATE}.sql

# Remove backups older than 30 days
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete

echo "Backup completed: $DATE"
```

### 4. Log Rotation

```bash
# Configure logrotate
sudo cat > /etc/logrotate.d/rapsody << EOF
/var/log/rapsody/*.log {
    daily
    missingok
    rotate 30
    compress
    notifempty
    create 640 $USER $USER
    postrotate
        pm2 reload rapsody-payroll-api
    endscript
}
EOF
```

## Troubleshooting

### Common Issues

#### 1. Database Connection Issues

```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check database connectivity
psql -h localhost -U rapsody_user -d rapsody_payroll_production -c "SELECT 1;"

# Check active connections
sudo -u postgres psql -c "SELECT count(*) FROM pg_stat_activity;"
```

#### 2. Application Not Starting

```bash
# Check PM2 logs
pm2 logs rapsody-payroll-api

# Check application logs
tail -f /var/log/rapsody/api-error.log

# Restart application
pm2 restart rapsody-payroll-api
```

#### 3. High Memory Usage

```bash
# Monitor memory usage
htop

# Check node.js memory
pm2 monit

# Restart with memory limit
pm2 restart rapsody-payroll-api --max-memory-restart 1G
```

#### 4. Slow Database Queries

```sql
-- Enable query logging
ALTER SYSTEM SET log_min_duration_statement = 1000; -- Log queries > 1s
SELECT pg_reload_conf();

-- Check slow queries
SELECT query, mean_time, calls
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

### Support Contacts

- **Technical Support**: support@rapsodysystems.zm
- **Emergency**: +260-XXX-XXXXX
- **Documentation**: https://docs.rapsodypayroll.com

### Version Information

- **System Version**: 1.0.0
- **Node.js**: 18 LTS
- **PostgreSQL**: 14+
- **Last Updated**: September 2025

---

**Important**: Always test deployments in a staging environment before applying to production. Keep this guide updated with any configuration changes.
