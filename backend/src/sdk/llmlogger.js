import dotenv from 'dotenv';
dotenv.config();

import OpenAI from 'openai';
import Redis from 'ioredis';
import {v4 as uuidv4} from 'uuid';

const groq = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: 'https://api.groq.com/openai/v1',
});
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export const llmCall = async({ messages, model = 'llama-3.3-70b-versatile', sessionId, stream = false }) => {
    const startTime = Date.now();
    let status = 'success';
    let errorMessage = null;
    let response = null;

    try {
        response = await groq.chat.completions.create({
            model,
            messages,
            stream,
        });
    } catch(err) {
        errorMessage = err.message;
        status = 'error';
        throw err;
    } finally {
        if (!stream) {
            const latencyMs = Date.now() - startTime;
            const usage = response?.usage || {};

            const log = {
                id: uuidv4(),
                sessionId,
                provider: 'groq',
                model,
                latencyMs,
                promptTokens: usage.prompt_tokens || 0,
                completionTokens: usage.completion_tokens || 0,
                totalTokens: usage.total_tokens || 0,
                status,
                errorMessage,
                inputPreview: messages.at(-1)?.content?.slice(0, 100),
                outputPreview: response?.choices?.[0]?.message?.content?.slice(0, 100),
                timestamp: new Date().toISOString(),
            };

            redis.xadd('inference-logs', 'MAXLEN', '~', 10000, '*', 'data', JSON.stringify(log)).catch(console.error);
        }
    }

    return response;
};