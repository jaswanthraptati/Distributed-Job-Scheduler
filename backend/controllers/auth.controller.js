import prisma from '../config/database.js';
import { hashPassword, comparePassword, generateToken } from '../utils/auth.js';

/**
 * Generate a URL-friendly slug.
 * @param {string} text 
 * @returns {string}
 */
function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/[^\w\-]+/g, '')       // Remove all non-word chars
    .replace(/\-\-+/g, '-')         // Replace multiple - with single -
    .replace(/^-+/, '')             // Trim - from start
    .replace(/-+$/, '');            // Trim - from end
}

/**
 * Register a new user and organization.
 */
export async function register(req, res, next) {
  const { email, password, firstName, lastName, organizationName, organizationSlug } = req.body;

  try {
    // 1. Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'Email is already registered',
      });
    }

    // 2. Determine organization details
    const orgName = organizationName || `${firstName}'s Workspace`;
    let orgSlug = organizationSlug || slugify(orgName);

    // Ensure orgSlug is unique (add random suffix if collision)
    let orgCollision = await prisma.organization.findUnique({
      where: { slug: orgSlug },
    });

    if (orgCollision) {
      if (organizationSlug) {
        return res.status(400).json({
          status: 'error',
          message: 'Organization URL slug is already taken',
        });
      }
      // Auto-resolve collisions for default workspace slugs
      orgSlug = `${orgSlug}-${Math.random().toString(36).substring(2, 6)}`;
    }

    // 3. Hash password
    const passwordHash = await hashPassword(password);

    // 4. Create Org and User in transaction
    const { user, organization } = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          name: orgName,
          slug: orgSlug,
        },
      });

      const usr = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          organizationId: org.id,
        },
      });

      return { user: usr, organization: org };
    });

    // 5. Generate token
    const token = generateToken(user);

    return res.status(201).json({
      status: 'success',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          organization: {
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Log in an existing user.
 */
export async function login(req, res, next) {
  const { email, password } = req.body;

  try {
    // 1. Fetch user by email
    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password',
      });
    }

    // 2. Compare password hashes
    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password',
      });
    }

    // 3. Generate token
    const token = generateToken(user);

    return res.status(200).json({
      status: 'success',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          organization: {
            id: user.organization.id,
            name: user.organization.name,
            slug: user.organization.slug,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get authenticated user profile.
 */
export async function me(req, res, next) {
  try {
    // req.user has already been verified and retrieved in authenticateToken
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { organization: true },
    });

    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User profile not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          organization: {
            id: user.organization.id,
            name: user.organization.name,
            slug: user.organization.slug,
          },
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
