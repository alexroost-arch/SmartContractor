# SmartContractor (Adorney)

Kinnisvara korrashoiu platvorm: objektid, hanked, lepingud, EVS 807 standardkataloog. Aluseks Project Base (auth, rollid, seaded).

**Dokumentatsioon:** [docs/INDEX.md](docs/INDEX.md) (ET) · [docs/en/INDEX.md](docs/en/INDEX.md) (EN)

d2: https://pwa-edgar-smartcontractor.d2.lumav.com · GitHub: https://github.com/alexroost-arch/SmartContractor

---

# Project Base Application

This is a full-stack web application framework that provides user authentication, role-based access control, system administration, and notification management capabilities. It serves as a foundation for building business applications with admin panels and user management.

## Features

- **User Authentication & Management**: Account creation, login, password reset, and account activation
- **Role-Based Access Control**: Granular permissions system with customizable roles
- **System Administration**: User accounts, roles, settings, and audit logging
- **Cron Job Management**: Schedule and monitor recurring tasks
- **Notification System**: Email templates, channels, and notification delivery
- **Dashboard**: Customizable widget-based dashboard
- **Admin Panel**: Complete administrative interface for system management

## Architecture Overview

The application uses a service-layer architecture with the following components:

- **Express.js Backend**: RESTful API server with session-based authentication
- **Vue.js Frontend**: Single-page application with component-based UI
- **MariaDB Database**: Relational database for application data
- **Service Layer**: Modular business logic separated into services
- **Middleware**: Authentication, error handling, and audit logging

## File Structure

### Core Application Files
- `server.js` — Express server with all functionality and service integration
- `package.json` — Node.js dependencies and scripts
- `.env` — Environment variables (not committed)

### Service Layer Architecture
- `services/` — Business logic separated into services:
  - `ErrorService.js` — Centralized error handling with structured error types
  - `CronService.js` — Cron job scheduling and execution management
  - `AuthService.js` — Authentication, authorization, and rate limiting
  - `index.js` — Service exports
- `middleware/` — Express middleware components:
  - `errorMiddleware.js` — Error handling and validation middleware
  - `authMiddleware.js` — Authentication and authorization middleware
- `config/` — Service configuration:
  - `services.js` — Centralized service configuration

### Frontend Components
- `public/` — Frontend code and static assets:
  - `index.template.html`, `index.html` — HTML template and generated entry page
  - `style.css` — Shared styling
  - `js/` — Vue application modules:
    - `app.js` — Bootstrap and configure the Vue application
    - `router.template.js`, `router.js` — Client-side route definitions
    - `components/` — Reusable Vue components (NavBar, Pager, GenericModal, etc.)
    - `views/` — Page-level Vue components (Dashboard, Accounts, Settings, etc.)
    - `utils/` — Frontend utility modules

### Routes and Database
- `routes/` — API route modules (auth, accounts, settings, dashboard, cron, etc.)
- `db.js` — Database connection and configuration
- `migrations/` — Database migration scripts
- `utils/` — Utility modules (audit logging, encryption, notifications, permissions)

## Setup

> **Development Server Note**
>
> If your development server hostname contains `devel2` or `devel3`, please read the additional setup instructions from `development_env_instructions.txt` before proceeding.

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file in the project root (copy from `.env.example`):
   ```dotenv
   # Application configuration
   APP_BASE_URL=http://localhost:3000
   APP_NAME=ProjectStart

   # Server configuration
   PORT=3000
   HOST=localhost
   NODE_ENV=development
   DISABLE_ERROR_LOGGING=false

   # Session configuration
   SESSION_SECRET=a9f5e8d2c7b1m4n6

   # Encryption key (32 bytes hex) for encrypting sensitive data
   ENC_KEY=a1b2c3d4e5f6789012345678901234567890abcdef1234567890abcdef123456

   # Database connection (MariaDB/MySQL)
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=projectstart_user
   DB_PASSWORD=secure_password
   DB_NAME=projectstart_db

   # Login brute-force protection settings
   LOGIN_MAX_ATTEMPTS_PER_USER=5
   LOGIN_MAX_ATTEMPTS_PER_IP=20
   LOGIN_ATTEMPT_WINDOW_MINUTES=15

   # Cron job flags directory
   CRON_FLAGS_DIR=./cron_enabled

   # Optional: Deployment configuration
   # SSH_TARGET=user@yourproduction-server.com
   ```

> **Database Setup Note**
>
> Ensure your MariaDB database, tables, and columns use the `utf8mb4` character set (e.g., `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`) to support full Unicode (including emojis). Avoid using other character sets or collations (e.g., `latin1_swedish_ci`), as they do not support 4-byte Unicode characters.

3. Start the server (runs database migrations and builds the frontend assets automatically):
   ```bash
   npm start
   ```

4. Access the application:
   - Navigate to `http://127.0.0.1:3000`
   - Create your first admin account through the system administrator
   - Login and explore the dashboard and admin features

## Core Features Documentation

### User Management
- **Account Creation**: Create user accounts with assigned roles
- **Account Activation**: Email-based account activation workflow
- **Password Management**: Secure password storage and reset functionality
- **Login Protection**: Brute-force protection with IP and user-based rate limiting

### Role-Based Access Control
- **Permission System**: Fine-grained permissions for pages and actions
- **Role Management**: Create, edit, and assign roles to users
- **Access Control**: Middleware-based route protection

### Administration
- **Settings Management**: System-wide configuration settings
- **Audit Logging**: Comprehensive logging of user actions
- **Login Monitoring**: Track and review user login attempts
- **Notification Management**: Configure email templates and channels

### Cron Jobs
- **Job Scheduling**: Create and manage recurring tasks using cron expressions
- **Execution Monitoring**: Track job status, logs, and performance
- **Manual Execution**: Trigger jobs on-demand
- **Job Management**: Start, stop, and manage job lifecycle

### Dashboard System
- **Widget-Based**: Modular dashboard with configurable widgets
- **Personalization**: User-specific dashboard layouts
- **Smart Components**: Dynamic content widgets (e.g., popular menu items)

## API Endpoints

### Authentication
- `POST /api/login` — { email, password } → sets session
- `POST /api/logout` — destroys session
- `POST /api/activate` — activate account with token

### Account Management
- `GET /api/accounts` — list user accounts (paginated)
- `POST /api/accounts` — create new account
- `PUT /api/accounts/:id` — update account
- `DELETE /api/accounts/:id` — delete account
- `POST /api/accounts/invite` — send account invitation
- `POST /api/accounts/:id/password-reset` — send password reset

### Roles & Permissions
- `GET /api/roles` — list roles
- `POST /api/roles` — create role
- `PUT /api/roles/:id` — update role
- `DELETE /api/roles/:id` — delete role
- `GET /api/menus` — get user's menu based on permissions

### System Administration
- `GET /api/settings` — get system settings
- `POST /api/settings` — create setting
- `PUT /api/settings/:key` — update setting
- `DELETE /api/settings/:key` — delete setting
- `GET /api/audit-logs` — get audit logs (paginated)

### Cron Jobs
- `GET /api/cron-jobs` — list cron jobs
- `POST /api/cron-jobs` — create cron job
- `PUT /api/cron-jobs/:id` — update cron job
- `DELETE /api/cron-jobs/:id` — delete cron job
- `POST /api/cron-jobs/:id/run` — execute cron job manually
- `POST /api/cron-jobs/:id/start` — start cron job
- `POST /api/cron-jobs/:id/stop` — stop cron job
- `GET /api/cron-jobs/:id/logs` — get cron job execution logs

### Dashboard
- `GET /api/dashboard/widget-types` — get available widget types
- `GET /api/dashboard/widgets` — get user's dashboard layout
- `PUT /api/dashboard/widgets` — update dashboard layout
- `GET /api/widget/:key` — get widget data
- `POST /api/dashboard/widget/widget-key/popularity` — update widget popularity

### Notifications
- `GET /api/notifications/templates` — get notification templates
- `POST /api/notifications/templates` — create template
- `PUT /api/notifications/templates/:id` — update template
- `DELETE /api/notifications/templates/:id` — delete template
- `GET /api/notifications/channels` — get notification channels
- `POST /api/notifications/channels` — create channel
- `PUT /api/notifications/channels/:id` — update channel
- `DELETE /api/notifications/channels/:id` — delete channel
- `GET /api/notifications/logs` — get notification delivery logs

## Frontend Architecture

The frontend is implemented with Vue.js (Vue 3) and Vue Router as native ES modules.

### Key Components
- **Navigation**: `NavBar.js` - Dynamic navigation based on user permissions
- **Pagination**: `Pager.js` - Consistent pagination component
- **Modals**: `GenericModal.js` - Reusable modal dialogs
- **Loading**: `Loader.js` - Loading states and overlay
- **Notifications**: `ToastContainer.js` & `ToastService.js` - User feedback system

### Page Views
Current available views include:
- `DashboardView.js` - Main dashboard with widgets
- `AccountsView.js` - User account management
- `RolesView.js` - Role and permission management
- `SettingsView.js` - System settings
- `CronJobsView.js` - Cron job management
- `NotificationTemplatesView.js` - Email template management
- `NotificationChannelsView.js` - Notification delivery channels
- `AuditLogsView.js` - System audit trail
- `ProfileView.js` - User profile management
- `MySettingsView.js` - Personal settings

### Adding New Pages
To add a new page:
1. Create a view component in `public/js/views`
2. Add route import and entry in `public/js/router.template.js`
3. Update permissions in `utils/permissionsRegistry.js`
4. Add menu item if needed

## Asset Versioning

Static JS and CSS assets are versioned automatically on each build to ensure clients always fetch the latest files without needing to clear their browser cache.

When you start the application via `npm start`, the `build.js` script generates:
- `public/index.html` from `public/index.template.html`
- `public/js/router.js` from `public/js/router.template.js`

Version placeholders (`{{VERSION}}`) are replaced with timestamps for cache busting.

## Production Deployment

A production deploy script is included for deploying to a live server via SSH:

1. Ensure your production `.env` file and `.nvmrc` are present
2. Run the deploy script:
   ```bash
   npm run deploy:prod
   ```
3. For custom SSH targets:
   ```bash
   SSH_TARGET=user@server.com REMOTE_DIR=/path/to/app npm run deploy:prod
   ```

### Apache Configuration
To route HTTP/HTTPS requests to the Node.js server, create a `.htaccess` file:

```apacheconf
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^(.*)$ http://127.0.0.1:3000/$1 [P,L]
</IfModule>
```

## Development Guidelines

- **Language**: All new code, comments, and configuration must be written in English
- **Architecture**: Follow the service-layer pattern for business logic
- **Error Handling**: Use centralized error handling through ErrorService
- **Security**: Implement proper authentication and authorization checks
- **Testing**: Structure services to be easily unit tested

## Service Layer Benefits

- **Separation of Concerns**: Business logic separated from routing and middleware
- **Testability**: Services can be unit tested independently
- **Scalability**: Individual services can be enhanced without affecting others
- **Error Handling**: Consistent error responses and logging across all endpoints
- **Resource Management**: Proper cleanup and monitoring (e.g., cron job processes)