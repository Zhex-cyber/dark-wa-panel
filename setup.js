const { execSync } = require('child_process');
const fs = require('fs');
const readline = require('readline');

console.log(`
╔══════════════════════════════════════════════╗
║    DARK-WA PANEL v3.0 - AUTO SETUP          ║
╚══════════════════════════════════════════════╝
`);

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

async function setup() {
    try {
        console.log('[1] Installing dependencies...');
        execSync('npm install', { stdio: 'inherit' });
        
        console.log('[2] Setting up MySQL...');
        execSync('sudo apt update && sudo apt install -y mysql-server', { stdio: 'inherit' });
        
        console.log('[3] Creating database...');
        execSync(`mysql -u root -p -e "
            CREATE DATABASE IF NOT EXISTS darkwa_db;
            USE darkwa_db;
            CREATE USER IF NOT EXISTS 'darkwa'@'localhost' IDENTIFIED BY 'Absolute123!';
            GRANT ALL PRIVILEGES ON darkwa_db.* TO 'darkwa'@'localhost';
            FLUSH PRIVILEGES;
        "`, { stdio: 'inherit' });
        
        console.log('[4] Setting up Nginx...');
        const nginxConfig = `
server {
    listen 80;
    server_name _;
    
    location / {
        root ${process.cwd()}/public;
        index index.html;
        try_files $uri $uri/ =404;
    }
    
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
    
    location /ws {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}`;
        
        fs.writeFileSync('/etc/nginx/sites-available/darkwa', nginxConfig);
        execSync('sudo ln -sf /etc/nginx/sites-available/darkwa /etc/nginx/sites-enabled/', { stdio: 'inherit' });
        execSync('sudo nginx -t && sudo systemctl reload nginx', { stdio: 'inherit' });
        
        console.log('[5] Creating PM2 startup...');
        execSync('npm install -g pm2', { stdio: 'inherit' });
        execSync('pm2 start server.js --name "darkwa"', { stdio: 'inherit' });
        execSync('pm2 save', { stdio: 'inherit' });
        execSync('pm2 startup', { stdio: 'inherit' });
        
        console.log(`
✅ SETUP COMPLETED!
────────────────────
Frontend: http://localhost
Backend: http://localhost:3000
WebSocket: ws://localhost:8080
Admin Login: absolute@gmail.com / Absolute
MySQL: root / Absolute123!
────────────────────
Start: pm2 start darkwa
Stop: pm2 stop darkwa
Logs: pm2 logs darkwa
        `);
        
    } catch (error) {
        console.error('Setup error:', error.message);
    } finally {
        rl.close();
    }
}

setup();