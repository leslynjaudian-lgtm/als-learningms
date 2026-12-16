import { verifyToken } from '../config/jwt.js';
import prisma from '../config/prisma.js';

/**
 * Middleware: Verify JWT Bearer token and attach user to request
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Invalid token format.' });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch (err) {
      return res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
    }

    // Verify user still exists and is ACTIVE
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        adminProfile: true,
        teacherProfile: {
          include: {
            learningCenter: true,
          },
        },
        learnerProfile: {
          include: {
            learningCenter: true,
            assignedTeacher: true,
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      const msg =
        user?.role === 'LEARNER'
          ? 'Dili aktibo ang imong account. Palihog kontaka ang imong ALS Teacher para sa tabang.'
          : 'Your account is inactive. Please contact the ALS District Coordinator for assistance.';
      return res.status(401).json({ error: msg });
    }

    if (
      (user.role === 'TEACHER' &&
        (user.teacherProfile?.isArchived ||
          String(user.teacherProfile?.status || 'Active').trim().toLowerCase() !== 'active')) ||
      (user.role === 'LEARNER' &&
        (user.learnerProfile?.isArchived ||
          String(user.learnerProfile?.status || 'Active').trim().toLowerCase() !== 'active'))
    ) {
      const msg =
        user.role === 'LEARNER'
          ? 'Dili aktibo ang imong account. Palihog kontaka ang imong ALS Teacher para sa tabang.'
          : 'Your account is inactive. Please contact the ALS District Coordinator for assistance.';
      return res.status(401).json({
        error: msg,
        code: 'ACCOUNT_INACTIVE',
      });
    }

    // Invalidate tokens issued prior to a password reset, deactivation, or archival
    if (decoded.iat) {
      const invalidatedSetting = await prisma.systemSetting.findUnique({
        where: { key: `session_invalidated_at_${user.id}` },
      });
      if (invalidatedSetting && decoded.iat * 1000 <= Number(invalidatedSetting.value)) {
        return res.status(401).json({
          error: 'Your session has been invalidated. Please sign in again.',
        });
      }
    }

    // Attach user details to request
    req.user = {
      id: user.id,
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      status: user.status,
      adminProfile: user.adminProfile,
      teacherProfile: user.teacherProfile,
      learnerProfile: user.learnerProfile,
      profileId:
        user.role === 'ADMIN'
          ? user.adminProfile?.id
          : user.role === 'TEACHER'
          ? user.teacherProfile?.id
          : user.learnerProfile?.id,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware: Enforce role-based access control
 * @param {string|string[]} roles - Single role or array of allowed roles
 */
export function requireRole(roles) {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. This action is restricted to [${allowed.join(', ')}] role.`,
      });
    }
    next();
  };
}

/**
 * Middleware: Optional authentication (doesn't fail if no token)
 */
export async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        adminProfile: true,
        teacherProfile: {
          include: {
            learningCenter: true,
          },
        },
        learnerProfile: {
          include: {
            learningCenter: true,
            assignedTeacher: true,
          },
        },
      },
    });
    const isInactiveOrArchivedProfile =
      (user?.role === 'TEACHER' &&
        (user.teacherProfile?.isArchived ||
          String(user.teacherProfile?.status || 'Active').trim().toLowerCase() !== 'active')) ||
      (user?.role === 'LEARNER' &&
        (user.learnerProfile?.isArchived ||
          String(user.learnerProfile?.status || 'Active').trim().toLowerCase() !== 'active'));

    let isSessionInvalidated = false;
    if (user && decoded.iat) {
      const invalidatedSetting = await prisma.systemSetting.findUnique({
        where: { key: `session_invalidated_at_${user.id}` },
      });
      if (invalidatedSetting && decoded.iat * 1000 <= Number(invalidatedSetting.value)) {
        isSessionInvalidated = true;
      }
    }

    if (user && user.status === 'ACTIVE' && !isInactiveOrArchivedProfile && !isSessionInvalidated) {
      req.user = {
        id: user.id,
        userId: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status,
        adminProfile: user.adminProfile,
        teacherProfile: user.teacherProfile,
        learnerProfile: user.learnerProfile,
        profileId:
          user.role === 'ADMIN'
            ? user.adminProfile?.id
            : user.role === 'TEACHER'
            ? user.teacherProfile?.id
            : user.learnerProfile?.id,
      };
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
}
