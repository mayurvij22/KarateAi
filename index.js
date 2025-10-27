import express from 'express';
import { config } from './config.js';
import logger from './logger.js';
import generateTestsRouter from './routes/generateTests.js';

const app = express();

app.use(express.json());
app.use('/generate-karate-tests', generateTestsRouter);

app.listen(config.port, () => {
  logger.info(`Karate test generator running at http://localhost:${config.port}`);
});
