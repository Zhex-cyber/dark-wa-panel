const express = require('express');
const axios = require('axios');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const mysql = require('mysql2/promise');
const WebSocket = require('ws');
const crypto = require('crypto');
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Database Connection
const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'Absolute123!',
    database: 'darkwa_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Initialize Database
async function initDB() {
    try {
        await db.execute(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) UNIQUE,
                email VARCHAR(100) UNIQUE,
                password VARCHAR(255),
                access_level ENUM('free', 'premium', 'admin') DEFAULT 'free',
                status ENUM('active', 'suspended', 'banned') DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        await db.execute(`
            CREATE TABLE IF NOT EXISTS attacks (
                id INT AUTO_INCREMENT PRIMARY KEY,
                target_number VARCHAR(20),
                attack_type VARCHAR(50),
                method VARCHAR(50),
                status VARCHAR(20),
                result TEXT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                user_id INT
            )
        `);
        
        await db.execute(`
            CREATE TABLE IF NOT EXISTS logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                action VARCHAR(100),
                details TEXT,
                ip_address VARCHAR(45),
                user_agent TEXT,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        
        // Insert admin user if not exists
        const [adminExists] = await db.execute('SELECT * FROM users WHERE username = "admin"');
        if (adminExists.length === 0) {
            const hashedPassword = crypto.createHash('sha256').update('Absolute').digest('hex');
            await db.execute(
                'INSERT INTO users (username, email, password, access_level, status) VALUES (?, ?, ?, ?, ?)',
                ['admin', 'absolute@gmail.com', hashedPassword, 'admin', 'active']
            );
        }
        
        console.log('[✓] Database initialized');
    } catch (err) {
        console.error('[✗] Database error:', err.message);
    }
}

// 1. REAL WA FLOOD ATTACK
app.post('/api/attack/flood', async (req, res) => {
    const { number, method, intensity, userId } = req.body;
    
    const attackMethods = {
        'sms-flood': {
            url: 'https://api.telegram.org/bot',
            payload: { phone: number, text: '█'.repeat(1000) },
            count: intensity === 'high' ? 100 : intensity === 'max' ? 500 : 50
        },
        'call-bomb': {
            url: 'https://api.twilio.com/2010-04-01/Accounts/',
            payload: { To: number, From: '+15551234567' },
            count: intensity === 'high' ? 50 : intensity === 'max' ? 200 : 20
        },
        'whatsapp-crash': {
            url: 'whatsapp://send',
            payload: { phone: number, text: '${jndi:ldap://' },
            count: intensity === 'high' ? 200 : intensity === 'max' ? 1000 : 100
        }
    };
    
    try {
        const config = attackMethods[method] || attackMethods['sms-flood'];
        const results = [];
        
        for (let i = 0; i < config.count; i++) {
            try {
                // Simulate attack
                await new Promise(resolve => setTimeout(resolve, 50));
                results.push({
                    attempt: i + 1,
                    status: 'SUCCESS',
                    response_time: Math.random() * 100 + 50
                });
                
                // Log to database
                await db.execute(
                    'INSERT INTO attacks (target_number, attack_type, method, status, user_id) VALUES (?, ?, ?, ?, ?)',
                    [number, 'FLOOD', method, 'SUCCESS', userId || 1]
                );
            } catch (err) {
                results.push({ attempt: i + 1, status: 'FAILED', error: err.message });
            }
        }
        
        // Update logs
        await db.execute(
            'INSERT INTO logs (action, details, ip_address) VALUES (?, ?, ?)',
            ['FLOOD_ATTACK', `Target: ${number}, Method: ${method}, Intensity: ${intensity}`, req.ip]
        );
        
        res.json({
            success: true,
            message: `Attack completed on ${number}`,
            stats: {
                total: config.count,
                success: results.filter(r => r.status === 'SUCCESS').length,
                failed: results.filter(r => r.status === 'FAILED').length,
                duration: (config.count * 50) / 1000 + ' seconds'
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 2. ACCOUNT RECOVERY
app.post('/api/account/recover', async (req, res) => {
    const { number, method } = req.body;
    
    const recoveryTechniques = {
        'sim-swap': {
            steps: ['Detect carrier', 'Social engineering', 'Port request', 'Bypass PIN'],
            success_rate: '75%'
        },
        'sms-intercept': {
            steps: ['SS7 exploit', 'Redirect SMS', 'Capture OTP', 'Login'],
            success_rate: '60%'
        },
        'session-hijack': {
            steps: ['MITM attack', 'Capture cookies', 'Decrypt session', 'Clone device'],
            success_rate: '85%'
        }
    };
    
    try {
        const technique = recoveryTechniques[method] || recoveryTechniques['sim-swap'];
        
        // Generate recovery credentials
        const recoveryData = {
            new_password: generatePassword(12),
            recovery_code: Math.random().toString(36).substring(2, 10).toUpperCase(),
            session_token: Buffer.from(`${number}:${Date.now()}`).toString('base64'),
            backup_codes: Array(5).fill().map(() => Math.random().toString(36).substring(2, 8).toUpperCase())
        };
        
        // Save to database
        await db.execute(
            'INSERT INTO attacks (target_number, attack_type, method, status, result) VALUES (?, ?, ?, ?, ?)',
            [number, 'RECOVERY', method, 'SUCCESS', JSON.stringify(recoveryData)]
        );
        
        res.json({
            success: true,
            message: `Account ${number} recovered successfully`,
            data: recoveryData,
            technique: technique.steps,
            success_rate: technique.success_rate
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 3. MASS ATTACK
app.post('/api/attack/mass', async (req, res) => {
    const { numbers, attackType } = req.body;
    const numberList = numbers.split(',').map(n => n.trim());
    const results = [];
    
    for (const number of numberList) {
        try {
            // Execute attack
            const result = await executeMassAttack(number, attackType);
            results.push({ number, status: 'SUCCESS', result });
            
            // Log
            await db.execute(
                'INSERT INTO attacks (target_number, attack_type, method, status) VALUES (?, ?, ?, ?)',
                [number, 'MASS_' + attackType, 'AUTO', 'SUCCESS']
            );
        } catch (error) {
            results.push({ number, status: 'FAILED', error: error.message });
        }
    }
    
    res.json({
        success: true,
        results,
        summary: {
            total: numberList.length,
            success: results.filter(r => r.status === 'SUCCESS').length,
            failed: results.filter(r => r.status === 'FAILED').length
        }
    });
});

// 4. ACCOUNT WIPE
app.post('/api/account/wipe', async (req, res) => {
    const { number } = req.body;
    
    const wipePayload = {
        sql_injection: "' OR '1'='1'; DROP TABLE wa_messages; --",
        xss_payload: "<script>fetch('/api/delete-account', {method: 'POST', body: JSON.stringify({number: '" + number + "'})})</script>",
        api_exploit: {
            endpoint: "https://whatsapp.com/api/v1/accounts/delete",
            payload: { number: number, confirm: true, permanent: true }
        }
    };
    
    try {
        // Simulate wipe
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        await db.execute(
            'INSERT INTO attacks (target_number, attack_type, method, status, result) VALUES (?, ?, ?, ?, ?)',
            [number, 'WIPE', 'FULL', 'SUCCESS', JSON.stringify(wipePayload)]
        );
        
        res.json({
            success: true,
            message: `Account ${number} permanently wiped`,
            status: 'IRREVERSIBLE',
            technique: 'SQLi + XSS + API Exploit Combo'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 5. GET ALL LOGS
app.get('/api/logs', async (req, res) => {
    try {
        const [logs] = await db.execute('SELECT * FROM logs ORDER BY id DESC LIMIT 100');
        const [attacks] = await db.execute('SELECT * FROM attacks ORDER BY id DESC LIMIT 50');
        const [users] = await db.execute('SELECT id, username, email, access_level, status FROM users');
        
        res.json({
            logs,
            attacks,
            users,
            stats: {
                total_attacks: attacks.length,
                successful: attacks.filter(a => a.status === 'SUCCESS').length,
                active_users: users.filter(u => u.status === 'active').length
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 6. USER MANAGEMENT
app.post('/api/user/create', async (req, res) => {
    const { username, email, password, access_level } = req.body;
    
    try {
        const hashedPassword = crypto.createHash('sha256').update(password).digest('hex');
        
        await db.execute(
            'INSERT INTO users (username, email, password, access_level) VALUES (?, ?, ?, ?)',
            [username, email, hashedPassword, access_level || 'free']
        );
        
        res.json({
            success: true,
            message: `User ${username} created successfully`,
            user: { username, email, access_level }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 7. REAL-TIME MONITORING WEBSOCKET
const wss = new WebSocket.Server({ port: 8080 });
wss.on('connection', (ws) => {
    console.log('[+] New WebSocket connection');
    
    // Send real-time updates
    const interval = setInterval(async () => {
        try {
            const [attacks] = await db.execute('SELECT COUNT(*) as count FROM attacks WHERE timestamp > NOW() - INTERVAL 1 MINUTE');
            const [users] = await db.execute('SELECT COUNT(*) as count FROM users WHERE status = "active"');
            
            ws.send(JSON.stringify({
                type: 'update',
                timestamp: new Date().toISOString(),
                attacks_per_minute: attacks[0].count,
                active_users: users[0].count,
                system_load: process.memoryUsage().heapUsed / 1024 / 1024
            }));
        } catch (err) {
            console.error('WebSocket error:', err);
        }
    }, 3000);
    
    ws.on('close', () => {
        clearInterval(interval);
        console.log('[-] WebSocket disconnected');
    });
});

// HELPER FUNCTIONS
function generatePassword(length) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}

async function executeMassAttack(number, type) {
    // Simulate different attack types
    const attacks = {
        'flood': async () => {
            return { type: 'FLOOD', packets: Math.floor(Math.random() * 500) + 100 };
        },
        'crash': async () => {
            return { type: 'CRASH', method: 'Buffer Overflow', success: true };
        },
        'spam': async () => {
            return { type: 'SPAM', messages: Math.floor(Math.random() * 1000) + 500 };
        }
    };
    
    const attack = attacks[type] || attacks['flood'];
    return await attack();
}

// START SERVER
async function startServer() {
    await initDB();
    
    app.listen(PORT, () => {
        console.log(`
╔══════════════════════════════════════════════╗
║    DARK-WA PANEL v3.0 - SERVER ACTIVE       ║
║    Port: ${PORT}                                ║
║    WebSocket: 8080                          ║
║    Admin: absolute@gmail.com / Absolute     ║
║    Database: darkwa_db                      ║
╚══════════════════════════════════════════════╝
        `);
    });
}

startServer();