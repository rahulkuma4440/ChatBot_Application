import dotenv from 'dotenv';
dotenv.config();

import Redis from 'ioredis';
import prisma from '../db/prismaClient.js';
import { redactPII } from '../utils/piiRedactor.js';

const redis=new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const STREAM_NAME="inference-logs";
const GROUP_NAME="inference-group";
const CONSUMER_NAME="consumer-1";

const initStream = async() => {
    try {
        await redis.xgroup(
            'CREATE',
            STREAM_NAME,
            GROUP_NAME,
            '$',
            'MKSTREAM'
        );
        console.log('Consumer group created');
    } catch(err) {
        if(!err.message.includes('BUSYGROUP')) throw err;
        console.log('Consumer group already exists');
    }
};

const processLog = async(log) => {

    await prisma.conversation.upsert({
        where: { id: log.sessionId },
        update: {},
        create: { id: log.sessionId },
    });

    await prisma.inferenceLog.create({
        data: {
            id: log.id,
            conversationId: log.sessionId,
            provider: log.provider,
            model: log.model,
            latencyMs: log.latencyMs,
            promptTokens: log.promptTokens,
            completionTokens: log.completionTokens,
            totalTokens: log.totalTokens,
            status: log.status,
            errorMessage: log.errorMessage || null,
            inputPreview: redactPII(log.inputPreview) || null,
            outputPreview: redactPII(log.outputPreview) || null,
        },
    });
};

const consume = async() => {
    await initStream();
    console.log('Redis consumer started, waiting for logs');

    while(1) {
        const results=await redis.xreadgroup(
            'GROUP', GROUP_NAME, CONSUMER_NAME,
            'COUNT', 10,
            'BLOCK', 5000,
            'STREAMS', STREAM_NAME, '>'
        );

        if(!results) continue;

        for (const [, messages] of results) {
            for (const [messageId, fields] of messages) {
                try {
                    const log = JSON.parse(fields[1]);
                    await processLog(log);
                    await redis.xack(STREAM_NAME, GROUP_NAME, messageId);
                    console.log(`Log saved: ${log.id}`);
                } catch (err) {
                    console.error(`Failed to process ${messageId}:`, err.message);
                }
            }
        }
    }
};

export default consume;