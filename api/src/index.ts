import express from 'express';
import { Request, Response } from 'express';
import cors from 'cors';
import { createClient } from 'redis';
import os from 'os';

const app = express();
const port = parseInt(process.env.PORT || '3000');

app.use(cors());
app.use(express.json());

let redisClient: ReturnType<typeof createClient> | null = null;

async function connectRedis() {
    try {
        redisClient = createClient({
            url: process.env.REDIS_URL || 'redis://redis:6379'
        });
        
        redisClient.on('error', (err) => {
            console.error('Redis Client Error:', err);
        });
        
        await redisClient.connect();
        console.log('Connected to Redis successfully');
    } catch (error) {
        console.error('Failed to connect to Redis:', error);
    }
}

connectRedis();

app.get('/api/stats', async (req: Request, res: Response) => {
    try {
        let visitCount = 0;
        
        if (redisClient && redisClient.isOpen) {
            await redisClient.incr('visit_count');
            const count = await redisClient.get('visit_count');
            visitCount = parseInt(count || '0');
        }
        
        res.json({
            service: 'api',
            hostname: os.hostname(),
            timestamp: new Date().toISOString(),
            visitCount,
            redisConnected: redisClient?.isOpen || false
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get stats' });
    }
});

app.get('/api/data', async (req: Request, res: Response) => {
    const mockData = [
        { id: 1, name: 'Container 1', status: 'Running', type: 'Frontend' },
        { id: 2, name: 'Container 2', status: 'Running', type: 'API' },
        { id: 3, name: 'Container 3', status: 'Running', type: 'Cache' }
    ];
    
    res.json({
        data: mockData,
        timestamp: new Date().toISOString(),
        source: 'api-service'
    });
});

app.post('/api/cache', async (req: Request, res: Response) => {
    const { key, value } = req.body;
    
    if (!key || !value) {
        return res.status(400).json({ error: 'Key and value are required' });
    }
    
    try {
        if (redisClient && redisClient.isOpen) {
            await redisClient.set(key, JSON.stringify(value), { EX: 3600 });
            res.json({ success: true, message: 'Cached successfully' });
        } else {
            res.status(503).json({ error: 'Redis not available' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to cache data' });
    }
});

app.get('/api/cache/:key', async (req: Request, res: Response) => {
    const { key } = req.params;
    
    try {
        if (redisClient && redisClient.isOpen) {
            const value = await redisClient.get(key);
            if (value) {
                res.json({ key, value: JSON.parse(value), cached: true });
            } else {
                res.status(404).json({ error: 'Key not found' });
            }
        } else {
            res.status(503).json({ error: 'Redis not available' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Failed to retrieve cached data' });
    }
});

app.get('/health', (req: Request, res: Response) => {
    res.json({
        status: 'healthy',
        service: 'api',
        uptime: process.uptime(),
        redis: redisClient?.isOpen || false
    });
});

app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 API Service running on http://0.0.0.0:${port}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'Development'}`);
});