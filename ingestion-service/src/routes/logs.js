import { Router } from 'express';
import prisma from '../db/prismaClient.js';

const router = Router();

// GET /stats/overview — total requests, avg latency, error rate, total tokens
router.get('/overview', async (req, res) => {
    try {
        const [total, errors, tokenAgg, latencyAgg] = await Promise.all([
            prisma.inferenceLog.count(),
            prisma.inferenceLog.count({ where: { status: 'error' } }),
            prisma.inferenceLog.aggregate({ _sum: { totalTokens: true } }),
            prisma.inferenceLog.aggregate({ _avg: { latencyMs: true } }),
        ]);

        res.json({
            totalRequests: total,
            errorCount: errors,
            errorRate: total > 0 ? ((errors / total) * 100).toFixed(1) : 0,
            avgLatencyMs: Math.round(latencyAgg._avg.latencyMs || 0),
            totalTokens: tokenAgg._sum.totalTokens || 0,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /stats/latency — avg latency per hour for last 24 hours
router.get('/latency', async (req, res) => {
    try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const logs = await prisma.inferenceLog.findMany({
            where: { timestamp: { gte: since } },
            select: { latencyMs: true, timestamp: true },
            orderBy: { timestamp: 'asc' },
        });

        // group by hour
        const grouped = {};
        for (const log of logs) {
            const hour = new Date(log.timestamp);
            hour.setMinutes(0, 0, 0);
            const key = hour.toISOString();
            if (!grouped[key]) grouped[key] = { total: 0, count: 0 };
            grouped[key].total += log.latencyMs;
            grouped[key].count += 1;
        }

        const result = Object.entries(grouped).map(([time, { total, count }]) => ({
            time: new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            avgLatency: Math.round(total / count),
        }));

        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /stats/requests — requests per hour for last 24 hours
router.get('/requests', async (req, res) => {
    try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const logs = await prisma.inferenceLog.findMany({
            where: { timestamp: { gte: since } },
            select: { timestamp: true, status: true },
            orderBy: { timestamp: 'asc' },
        });

        const grouped = {};
        for (const log of logs) {
            const hour = new Date(log.timestamp);
            hour.setMinutes(0, 0, 0);
            const key = hour.toISOString();
            if (!grouped[key]) grouped[key] = { requests: 0, errors: 0 };
            grouped[key].requests += 1;
            if (log.status === 'error') grouped[key].errors += 1;
        }

        const result = Object.entries(grouped).map(([time, data]) => ({
            time: new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            ...data,
        }));

        res.json(result);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;
