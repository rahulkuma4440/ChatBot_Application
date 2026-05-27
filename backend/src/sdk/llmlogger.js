import dotenv from 'dotenv';
dotenv.config();

import OpenAI from 'openai';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

const providers = {
    groq: new OpenAI({
        apiKey: process.env.GROQ_API_KEY,
        baseURL: 'https://api.groq.com/openai/v1',
    }),
    openai: new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
    }),
};

const defaultModels = {
    groq: 'llama-3.3-70b-versatile',
    openai: 'gpt-4o',
};

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export const llmCall = async({ messages, provider = 'groq', model, sessionId, stream = false }) => {
    const client = providers[provider];
    if (!client) throw new Error(`Unsupported provider: ${provider}`);

    const resolvedModel = model || defaultModels[provider];
    const startTime = Date.now();
    let status = 'success';
    let errorMessage = null;
    let response = null;

    try {
        response = await client.chat.completions.create({
            model: resolvedModel,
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
                provider,
                model: resolvedModel,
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