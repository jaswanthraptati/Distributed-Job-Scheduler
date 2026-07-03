import app from './config/express.js';
import config from './config/index.js';
import { startScheduler } from './services/scheduler.service.js';

const server = app.listen(config.port, () => {
  console.log(`Server running in ${config.env} mode on port ${config.port}`);
  
  // Start the background job scheduler
  startScheduler();
});

export default server;
