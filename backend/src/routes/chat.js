import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { llmCall } from '../sdk/llmlogger.js';
import prisma from '../db/prismaClient.js';

const router = Router();

router.post('/message', async (req, res) => {
    const { message, sessionId, conversationHistory = [] } = req.body;
    const currentSessionId = sessionId || uuidv4();

    try {
        await prisma.conversation.upsert({
            where: { id: currentSessionId },
            update: {},
            create: { id: currentSessionId },
        });

        await prisma.message.create({
            data: {
                conversationId: currentSessionId,
                role: 'user',
                content: message,
            },
        });

        const messages = [
            { role: 'system', content: 'You are a helpful assistant.' },
            ...conversationHistory,
            { role: 'user', content: message },
        ];

        const response = await llmCall({
            messages,
            sessionId: currentSessionId,
            model: 'llama-3.3-70b-versatile',
        });

        const reply = response.choices[0].message.content;

        await prisma.message.create({
            data: {
                conversationId: currentSessionId,
                role: 'assistant',
                content: reply,
            },
        });

        res.json({ reply, sessionId: currentSessionId });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: 'Something went wrong', details: err.message });
    }
});

export default router;