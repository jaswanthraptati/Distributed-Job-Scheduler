import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import config from './index.js';
import routes from '../routes/index.js';
import errorHandler from '../middleware/error.js';

const app = express();

app.use(cors({ origin: config.cors.origin, credentials: true }));
app.use(morgan(config.env === 'development' ? 'dev' : 'combined'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api', routes);

app.use(errorHandler);

export default app;
