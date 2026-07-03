import prisma from '../config/database.js';

/**
 * Create a new Project (scoped to current user's organization).
 */
export async function createProject(req, res, next) {
  const { name, description } = req.body;
  const organizationId = req.user.organizationId;

  try {
    const existingProject = await prisma.project.findFirst({
      where: {
        organizationId,
        name,
      },
    });

    if (existingProject) {
      return res.status(400).json({
        status: 'error',
        message: 'A project with this name already exists in your organization',
      });
    }

    const project = await prisma.project.create({
      data: {
        name,
        description,
        organizationId,
      },
    });

    return res.status(201).json({
      status: 'success',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List all Projects for user's organization.
 */
export async function listProjects(req, res, next) {
  const organizationId = req.user.organizationId;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const search = req.query.search || '';
  const skip = (page - 1) * limit;

  try {
    const where = {
      organizationId,
      ...(search ? { name: { contains: search } } : {}),
    };

    const [projects, total] = await prisma.$transaction([
      prisma.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      prisma.project.count({ where }),
    ]);

    return res.status(200).json({
      status: 'success',
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      data: { projects },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get a Project by ID (must belong to user's organization).
 */
export async function getProject(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const project = await prisma.project.findFirst({
      where: {
        id,
        organizationId,
      },
      include: {
        _count: {
          select: { queues: true, jobs: true },
        },
      },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update a Project (must belong to user's organization).
 */
export async function updateProject(req, res, next) {
  const { id } = req.params;
  const { name, description } = req.body;
  const organizationId = req.user.organizationId;

  try {
    const project = await prisma.project.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found',
      });
    }

    const updateData = {};
    if (name && name !== project.name) {
      const collision = await prisma.project.findFirst({
        where: {
          organizationId,
          name,
        },
      });

      if (collision) {
        return res.status(400).json({
          status: 'error',
          message: 'A project with this name already exists in your organization',
        });
      }
      updateData.name = name;
    }
    if (description !== undefined) {
      updateData.description = description;
    }

    const updatedProject = await prisma.project.update({
      where: { id },
      data: updateData,
    });

    return res.status(200).json({
      status: 'success',
      data: { project: updatedProject },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a Project (must belong to user's organization).
 */
export async function deleteProject(req, res, next) {
  const { id } = req.params;
  const organizationId = req.user.organizationId;

  try {
    const project = await prisma.project.findFirst({
      where: {
        id,
        organizationId,
      },
    });

    if (!project) {
      return res.status(404).json({
        status: 'error',
        message: 'Project not found',
      });
    }

    await prisma.project.delete({
      where: { id },
    });

    return res.status(200).json({
      status: 'success',
      message: 'Project deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}
