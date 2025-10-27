import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import logger from './logger.js';
import generateTestsRouter from './routes/generateTests.js';

const app = express();

// ✅ Enable CORS
app.use(cors({
  origin: ['http://127.0.0.1:5500', 'http://localhost:5500'], // allowed frontend origins
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type'],
}));

app.use(express.json());
app.use('/generate-karate-tests', generateTestsRouter);

app.listen(config.port, () => {
  logger.info(`Karate test generator running at http://localhost:${config.port}`);
});
