import { verifyToken } from '../utils/auth.js';
import prisma from '../config/database.js';

/**
 * Middleware to authenticate requests via JWT.
 */
export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      status: 'error',
      message: 'Access token is missing or invalid',
    });
  }

  try {
    const decoded = verifyToken(token);
    
    // Optional: Double-check if the user still exists in the DB
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        organizationId: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'User associated with this token no longer exists',
      });
    }

    // Attach user information to request
    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication Error:', error.message);
    return res.status(403).json({
      status: 'error',
      message: 'Token is invalid or expired',
    });
  }
}
