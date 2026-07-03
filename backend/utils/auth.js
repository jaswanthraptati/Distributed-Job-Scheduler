import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../config/index.js';

/**
 * Hash a plain text password.
 * @param {string} password 
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

/**
 * Compare a plain text password with a hash.
 * @param {string} password 
 * @param {string} hash 
 * @returns {Promise<boolean>}
 */
export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Generate a JWT token for a user.
 * @param {object} user 
 * @returns {string}
 */
export function generateToken(user) {
  const payload = {
    userId: user.id,
    email: user.email,
    organizationId: user.organizationId,
  };
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

/**
 * Verify a JWT token.
 * @param {string} token 
 * @returns {object}
 */
export function verifyToken(token) {
  return jwt.verify(token, config.jwt.secret);
}
