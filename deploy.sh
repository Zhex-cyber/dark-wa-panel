#!/bin/bash

echo "[⚡] DARK-WA PANEL v3.0 - AUTO DEPLOY"
echo "====================================="

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MySQL
sudo apt install -y mysql-server
sudo systemctl start mysql
sudo systemctl enable mysql

# Install Nginx
sudo apt install -y nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Install PM2
sudo npm install -g pm2

# Clone or create project
cd /opt
sudo git clone https://github.com/your-repo/dark-wa-panel.git || sudo mkdir dark-wa-panel
cd dark-wa-panel

# Copy files
sudo cp -r /path/to/your/files/* .

# Install dependencies
sudo npm install

# Setup database
sudo mysql -u root -p <<EOF
CREATE DATABASE IF NOT EXISTS darkwa_db;
CREATE USER IF NOT EXISTS 'darkwa'@'localhost' IDENTIFIED BY 'Absolute123!';
GRANT ALL PRIVILEGES ON darkwa_db.* TO 'darkwa'@'localhost';
FLUSH PRIVILEGES;
EOF

# Setup Nginx
sudo cp nginx.conf /etc/nginx/sites-available/darkwa
sudo ln -sf /etc/nginx/sites-available/darkwa /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Start application
sudo pm2 start server.js --name darkwa
sudo pm2 save
sudo pm2 startup

# Set permissions
sudo chown -R www-data:www-data /opt/dark-wa-panel
sudo chmod -R 755 /opt/dark-wa-panel/public

echo "✅ DEPLOYMENT COMPLETE!"
echo "Access at: http://$(curl -s ifconfig.me)"
echo "Admin: absolute@gmail.com / Absolute"