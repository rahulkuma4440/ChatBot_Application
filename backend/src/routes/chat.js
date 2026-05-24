import {Router} from 'express';
import {llmCall} from '../sdk/llmlogger.js';
import {v4 as uuidv4} from 'uuid';

const router=Router();

router.post('/message', async(req, res) => {
    const {message, sessionId, conversationHistory=[]} = req.body;

    const messages=[
        {role: 'system', content: 'You are a helpful assistant.' },
        ...conversationHistory,
        {role: 'user', content: message},
    ]

    const response=await llmCall({
        messages,
        sessionId: sessionId || uuidv4(),
        model: 'llama-3.3-70b-versatile',
    });

    const reply=response.choices[0].message.content;

    return res.json({
        reply, 
        sessionId: sessionId || uuidv4(),
    });
});

export default router;