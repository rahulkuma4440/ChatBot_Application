import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import logRoutes from './routes/logs.js';
import consume from './consumer/redisConsumer.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'ingestion-service' }));

app.use('/ingest', logRoutes);

app.listen(PORT, () => {
  console.log(`Ingestion service running on http://localhost:${PORT}`);
});

consume().catch(console.error);
