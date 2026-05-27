import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();
import chatRoutes from './routes/chat.js';

const app=express();
const PORT=process.env.PORT || 4000;

app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:5173'] }));
app.use(express.json());

app.use('/health', (req, res) => res.status(200).json({ service: 'chatbot-backend'}));

app.use('/api/chat', chatRoutes);

app.listen(PORT, () => {
    console.log(`Chatbot backend running on https://localhost:${PORT}`);
});