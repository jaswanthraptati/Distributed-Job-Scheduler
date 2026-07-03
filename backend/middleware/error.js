import config from '../config/index.js';

/**
 * Global error handling middleware.
 */
export default function errorHandler(err, req, res, next) {
  console.error('Unhandled Server Error:', err);

  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json({
    status: 'error',
    message,
    ...(config.env === 'development' ? { stack: err.stack } : {}),
  });
}
