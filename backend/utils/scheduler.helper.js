import { CronExpressionParser } from 'cron-parser';

/**
 * Calculate the next execution DateTime for a cron expression.
 * @param {string} cronExpression 
 * @param {Date} [fromDate]
 * @returns {Date}
 */
export function calculateNextCronRun(cronExpression, fromDate = new Date()) {
  try {
    const interval = CronExpressionParser.parse(cronExpression, { currentDate: fromDate });
    return interval.next().toDate();
  } catch (error) {
    throw new Error(`Invalid cron expression "${cronExpression}": ${error.message}`);
  }
}

/**
 * Calculate the backoff delay (in milliseconds) based on the retry policy and attempt count.
 * @param {object} retryPolicy 
 * @param {number} attemptCount - The number of attempts that have failed so far.
 * @returns {number} Delay in milliseconds
 */
export function calculateBackoff(retryPolicy, attemptCount) {
  if (!retryPolicy) return 0;
  
  const factor = retryPolicy.backoffFactor || 2;
  let delaySec = 0;

  switch (retryPolicy.strategy) {
    case 'FIXED':
      delaySec = factor;
      break;
    case 'LINEAR':
      delaySec = factor * attemptCount;
      break;
    case 'EXPONENTIAL':
    default:
      // e.g., attemptCount = 1 -> 2^0 * factor = 1 * factor
      //       attemptCount = 2 -> 2^1 * factor = 2 * factor
      //       attemptCount = 3 -> 2^2 * factor = 4 * factor
      delaySec = Math.pow(2, attemptCount - 1) * factor;
      break;
  }

  return delaySec * 1000;
}
