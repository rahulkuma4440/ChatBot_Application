import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import Redis from 'ioredis';
import { llmCall } from '../sdk/llmlogger.js';
import prisma from '../db/prismaClient.js';

const router = Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.post('/message', async (req, res) => {
    const { message, sessionId, conversationHistory = [] } = req.body;
    const currentSessionId = sessionId || uuidv4();

    try {
        await prisma.conversation.upsert({
            where: { id: currentSessionId },
            update: {},
            create: { id: currentSessionId, title: message.slice(0, 50) },
        });

        await prisma.message.create({
            data: { conversationId: currentSessionId, role: 'user', content: message },
        });

        const messages = [
            { role: 'system', content: 'You are a helpful assistant.' },
            ...conversationHistory,
            { role: 'user', content: message },
        ];

        // SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        res.write(`data: ${JSON.stringify({ sessionId: currentSessionId })}\n\n`);

        const startTime = Date.now();
        const stream = await llmCall({
            messages,
            sessionId: currentSessionId,
            model: 'llama-3.3-70b-versatile',
            stream: true,
        });

        let fullReply = '';

        for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content || '';
            if (text) {
                fullReply += text;
                res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
            }
        }

        await prisma.message.create({
            data: { conversationId: currentSessionId, role: 'assistant', content: fullReply },
        });

        redis.xadd('inference-logs', 'MAXLEN', '~', 10000, '*', 'data', JSON.stringify({
            id: uuidv4(),
            sessionId: currentSessionId,
            provider: 'groq',
            model: 'llama-3.3-70b-versatile',
            latencyMs: Date.now() - startTime,
            promptTokens: 0,
            completionTokens: 0,
            totalTokens: 0,
            status: 'success',
            inputPreview: message.slice(0, 100),
            outputPreview: fullReply.slice(0, 100),
            timestamp: new Date().toISOString(),
        })).catch(console.error);

        res.write('data: [DONE]\n\n');
        res.end();

    } catch (err) {
        console.error(err.message);
        res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
        res.end();
    }
});

router.delete('/conversations/:id', async (req, res) => {
    try {
        await prisma.message.deleteMany({ where: { conversationId: req.params.id } });
        await prisma.inferenceLog.deleteMany({ where: { conversationId: req.params.id } });
        await prisma.conversation.delete({ where: { id: req.params.id } });
        res.json({ message: 'Conversation deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/conversations', async (req, res) => {
    try {
        const conversations = await prisma.conversation.findMany({
            orderBy: { createdAt: 'desc' },
            select: { id: true, title: true, createdAt: true },
        });
        res.json(conversations);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/conversations/:id/messages', async (req, res) => {
    try {
        const messages = await prisma.message.findMany({
            where: { conversationId: req.params.id },
            orderBy: { createdAt: 'asc' },
            select: { role: true, content: true },
        });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

export default router;