const WebSocket = require('ws');
const mysql = require('mysql2/promise');

const wss = new WebSocket.Server({ port: 8081 });

wss.on('connection', async (ws) => {
    console.log('[+] Monitor connected');
    
    const db = await mysql.createConnection({
        host: 'localhost',
        user: 'darkwa',
        password: 'Absolute123!',
        database: 'darkwa_db'
    });
    
    const interval = setInterval(async () => {
        try {
            const [attacks] = await db.execute(
                'SELECT COUNT(*) as count FROM attacks WHERE timestamp > NOW() - INTERVAL 1 MINUTE'
            );
            const [users] = await db.execute(
                'SELECT COUNT(*) as count FROM users WHERE status = "active"'
            );
            const [success] = await db.execute(
                'SELECT COUNT(*) as count FROM attacks WHERE status = "SUCCESS" AND timestamp > NOW() - INTERVAL 5 MINUTE'
            );
            
            ws.send(JSON.stringify({
                type: 'monitor',
                timestamp: new Date().toISOString(),
                attacks_per_minute: attacks[0].count,
                active_users: users[0].count,
                success_rate: success[0].count,
                memory_usage: process.memoryUsage().heapUsed / 1024 / 1024
            }));
        } catch (err) {
            console.error('Monitor error:', err);
        }
    }, 2000);
    
    ws.on('close', () => {
        clearInterval(interval);
        db.end();
        console.log('[-] Monitor disconnected');
    });
});

console.log('[✓] Monitor running on port 8081');