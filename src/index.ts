import express from 'express';
import { Request, Response } from 'express';
import os from 'os';

const app = express();
const port = parseInt(process.env.PORT || '8080');

const API_URL = process.env.API_URL || 'http://api:3000';

const HTML_TEMPLATE = `
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cloud Run Docker Compose Demo</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
        }
        .container {
            background: white;
            padding: 3rem;
            border-radius: 1.5rem;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            max-width: 650px;
            width: 90%;
        }
        h1 {
            color: #333;
            text-align: center;
            margin-bottom: 2rem;
            font-size: 2rem;
        }
        .logo {
            text-align: center;
            margin-bottom: 2rem;
        }
        .logo-container {
            display: flex;
            justify-content: center;
            gap: 2rem;
            align-items: center;
        }
        .info-card {
            background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
            padding: 1.5rem;
            border-radius: 1rem;
            margin: 1.5rem 0;
        }
        .info-item {
            display: flex;
            justify-content: space-between;
            padding: 0.75rem 0;
            border-bottom: 1px solid rgba(255, 255, 255, 0.3);
        }
        .info-item:last-child {
            border-bottom: none;
        }
        .info-label {
            font-weight: 600;
            color: #4a5568;
        }
        .info-value {
            color: #2d3748;
            font-family: 'Courier New', monospace;
        }
        .timestamp {
            text-align: center;
            font-size: 1.5rem;
            color: #764ba2;
            font-weight: bold;
            margin: 2rem 0;
            padding: 1rem;
            background: rgba(118, 75, 162, 0.1);
            border-radius: 0.5rem;
        }
        .footer {
            text-align: center;
            margin-top: 2rem;
            color: #718096;
            font-size: 0.9rem;
        }
        .status-badge {
            display: inline-block;
            padding: 0.25rem 0.75rem;
            background: #48bb78;
            color: white;
            border-radius: 9999px;
            font-size: 0.875rem;
            font-weight: 600;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="logo">
            <div class="logo-container">
                <div style="font-size: 3rem;">🐳</div>
                <div style="font-size: 2rem;">+</div>
                <div style="font-size: 3rem;">☁️</div>
            </div>
        </div>
        <h1>Cloud Run + Docker Compose</h1>
        
        <div class="timestamp">
            {{TIMESTAMP}}
        </div>
        
        <div class="info-card">
            <div class="info-item">
                <span class="info-label">Status</span>
                <span class="status-badge">Running</span>
            </div>
            <div class="info-item">
                <span class="info-label">Environment</span>
                <span class="info-value">{{ENVIRONMENT}}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Hostname</span>
                <span class="info-value">{{HOSTNAME}}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Node Version</span>
                <span class="info-value">{{NODE_VERSION}}</span>
            </div>
            <div class="info-item">
                <span class="info-label">Message</span>
                <span class="info-value">{{MESSAGE}}</span>
            </div>
        </div>
        
        <div class="footer">
            <p>TypeScript + Express on Cloud Run</p>
            <p style="margin-top: 0.5rem;">Deployed via Docker Compose 🚀</p>
        </div>
    </div>
    <script>
        async function fetchStats() {
            try {
                const response = await fetch('/api-proxy/stats');
                const data = await response.json();
                if (data.visitCount) {
                    const badge = document.querySelector('.status-badge');
                    if (badge) {
                        badge.textContent = 'Running (Visits: ' + data.visitCount + ')';
                    }
                }
            } catch (error) {
                console.error('Failed to fetch stats:', error);
            }
        }
        
        fetchStats();
    </script>
</body>
</html>
`;

app.get('/', (req: Request, res: Response) => {
    const html = HTML_TEMPLATE
        .replace('{{TIMESTAMP}}', new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }))
        .replace('{{ENVIRONMENT}}', process.env.ENVIRONMENT || 'Development')
        .replace('{{HOSTNAME}}', os.hostname())
        .replace('{{NODE_VERSION}}', process.version)
        .replace('{{MESSAGE}}', process.env.MESSAGE || 'Hello from Docker Compose!');
    
    res.send(html);
});

app.get('/health', (req: Request, res: Response) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

app.get('/api/info', (req: Request, res: Response) => {
    res.json({
        hostname: os.hostname(),
        platform: os.platform(),
        architecture: os.arch(),
        cpus: os.cpus().length,
        memory: {
            total: os.totalmem(),
            free: os.freemem()
        },
        nodeVersion: process.version,
        environment: process.env.ENVIRONMENT || 'Development',
        timestamp: new Date().toISOString()
    });
});

app.get('/api-proxy/stats', async (req: Request, res: Response) => {
    try {
        const response = await fetch(`${API_URL}/api/stats`);
        const data = await response.json();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stats from API service' });
    }
});

app.get('/api-proxy/data', async (req: Request, res: Response) => {
    try {
        const response = await fetch(`${API_URL}/api/data`);
        const data = await response.json();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch data from API service' });
    }
});

app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 Server is running on http://0.0.0.0:${port}`);
    console.log(`Environment: ${process.env.ENVIRONMENT || 'Development'}`);
});