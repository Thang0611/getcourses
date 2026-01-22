/**
 * PM2 Master Ecosystem Configuration
 * Manages ALL services: Client (Frontend), Server (Backend API), and Workers
 * 
 * Usage:
 *   - Start all: pm2 start ecosystem.config.js
 *   - Restart all: pm2 restart ecosystem.config.js
 *   - Stop all: pm2 stop ecosystem.config.js
 *   - Individual: pm2 restart api | client | workers
 */

const fs = require('fs');
const path = require('path');

// Load .env.production for client
const clientEnvPath = path.join(__dirname, 'clone-app', '.env.production');
let clientEnvVars = {};
if (fs.existsSync(clientEnvPath)) {
  const content = fs.readFileSync(clientEnvPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const match = trimmed.match(/^([^=]+)=(.*)$/);
      if (match) {
        clientEnvVars[match[1].trim()] = match[2].trim();
      }
    }
  });
}

// Load .env for server
const serverEnvPath = path.join(__dirname, 'server', '.env');
let serverEnvVars = {};
if (fs.existsSync(serverEnvPath)) {
  const content = fs.readFileSync(serverEnvPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const match = trimmed.match(/^([^=]+)=(.*)$/);
      if (match) {
        serverEnvVars[match[1].trim()] = match[2].trim();
      }
    }
  });
}

module.exports = {
  apps: [
    // ==================== CLIENT (FRONTEND - Next.js) ====================
    {
      name: 'client',
      script: './node_modules/next/dist/bin/next',
      cwd: '/root/project/clone-app',
      args: 'start -p 4000',
      instances: 1,
      exec_mode: 'fork',
      
      // Environment variables
      env: {
        NODE_ENV: 'production',
        PORT: 4000,
        NEXTAUTH_URL: clientEnvVars.NEXTAUTH_URL || 'https://getcourses.net',
        NEXTAUTH_SECRET: clientEnvVars.NEXTAUTH_SECRET || '',
        ADMIN_EMAIL: clientEnvVars.ADMIN_EMAIL || '',
        ADMIN_PASSWORD_HASH: clientEnvVars.ADMIN_PASSWORD_HASH || '',
        NEXT_PUBLIC_API_URL: clientEnvVars.NEXT_PUBLIC_API_URL || 'https://api.getcourses.net',
        NEXT_PUBLIC_SOCKET_URL: clientEnvVars.NEXT_PUBLIC_SOCKET_URL || 'https://api.getcourses.net'
      },
      
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000,
        NEXTAUTH_URL: clientEnvVars.NEXTAUTH_URL || 'https://getcourses.net',
        NEXTAUTH_SECRET: clientEnvVars.NEXTAUTH_SECRET || '',
        ADMIN_EMAIL: clientEnvVars.ADMIN_EMAIL || '',
        ADMIN_PASSWORD_HASH: clientEnvVars.ADMIN_PASSWORD_HASH || '',
        NEXT_PUBLIC_API_URL: clientEnvVars.NEXT_PUBLIC_API_URL || 'https://api.getcourses.net',
        NEXT_PUBLIC_SOCKET_URL: clientEnvVars.NEXT_PUBLIC_SOCKET_URL || 'https://api.getcourses.net'
      },
      
      // Logs
      error_file: '/root/project/clone-app/logs/error.log',
      out_file: '/root/project/clone-app/logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Auto restart
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      max_memory_restart: '1G',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 3000
    },

    // ==================== SERVER (BACKEND API - Express) ====================
    {
      name: 'server',
      script: './server.js',
      cwd: '/root/project/server',
      instances: 2,
      exec_mode: 'cluster',
      
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        ...serverEnvVars
      },
      
      // Logs
      error_file: '/root/project/server/logs/backend-error.log',
      out_file: '/root/project/server/logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Auto restart
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      max_memory_restart: '500M',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 3000,
      ignore_watch: ['node_modules', 'logs', 'Staging_Download']
    },

    // ==================== WORKERS (PYTHON REDIS WORKERS) ====================
    {
      name: 'workers',
      script: 'worker_rq.py',
      interpreter: 'python3',
      cwd: '/root/project/server/udemy_dl',
      instances: 2,
      exec_mode: 'fork',
      
      env: {
        ...serverEnvVars
      },
      
      // Logs
      error_file: '/root/project/server/logs/worker-error.log',
      out_file: '/root/project/server/logs/worker-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Auto restart
      autorestart: true,
      max_restarts: 10,
      min_uptime: '30s',
      restart_delay: 5000,
      max_memory_restart: '2G',
      kill_timeout: 30000,
      watch: false,
      instance_var: 'INSTANCE_ID'
    }
  ]
};
