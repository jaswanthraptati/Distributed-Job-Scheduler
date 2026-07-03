import prisma from '../config/database.js';

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/**
 * Create a new Organization.
 */
export async function createOrg(req, res, next) {
  const { name, slug } = req.body;

  try {
    const orgSlug = slug || slugify(name);

    const existingOrg = await prisma.organization.findUnique({
      where: { slug: orgSlug },
    });

    if (existingOrg) {
      return res.status(400).json({
        status: 'error',
        message: 'Organization slug is already in use',
      });
    }

    const org = await prisma.organization.create({
      data: { name, slug: orgSlug },
    });

    return res.status(201).json({
      status: 'success',
      data: { organization: org },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List all Organizations (with search & pagination).
 */
export async function listOrgs(req, res, next) {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const search = req.query.search || '';
  const skip = (page - 1) * limit;

  try {
    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { slug: { contains: search } },
          ],
        }
      : {};

    const [organizations, total] = await prisma.$transaction([
      prisma.organization.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      prisma.organization.count({ where }),
    ]);

    return res.status(200).json({
      status: 'success',
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      data: { organizations },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get an Organization by ID.
 */
export async function getOrg(req, res, next) {
  const { id } = req.params;

  try {
    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: { users: true, projects: true },
        },
      },
    });

    if (!organization) {
      return res.status(404).json({
        status: 'error',
        message: 'Organization not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update an Organization.
 */
export async function updateOrg(req, res, next) {
  const { id } = req.params;
  const { name, slug } = req.body;

  try {
    const existingOrg = await prisma.organization.findUnique({
      where: { id },
    });

    if (!existingOrg) {
      return res.status(404).json({
        status: 'error',
        message: 'Organization not found',
      });
    }

    const updateData = {};
    if (name) updateData.name = name;
    if (slug) {
      const orgSlug = slugify(slug);
      if (orgSlug !== existingOrg.slug) {
        const slugCollision = await prisma.organization.findUnique({
          where: { slug: orgSlug },
        });

        if (slugCollision) {
          return res.status(400).json({
            status: 'error',
            message: 'Organization slug is already in use',
          });
        }
        updateData.slug = orgSlug;
      }
    }

    const organization = await prisma.organization.update({
      where: { id },
      data: updateData,
    });

    return res.status(200).json({
      status: 'success',
      data: { organization },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete an Organization.
 */
export async function deleteOrg(req, res, next) {
  const { id } = req.params;

  try {
    const existingOrg = await prisma.organization.findUnique({
      where: { id },
    });

    if (!existingOrg) {
      return res.status(404).json({
        status: 'error',
        message: 'Organization not found',
      });
    }

    // SQLite cascade delete handled via Prisma relation constraints in schema
    await prisma.organization.delete({
      where: { id },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Organization deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}
