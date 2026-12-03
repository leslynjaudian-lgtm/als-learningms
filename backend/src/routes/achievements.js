import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import { evaluateAndAwardAchievements } from '../services/achievementService.js';

const router = Router();

// ---------------------
// GET /api/achievements/me
// Retrieve the signed-in learner's own achievements (with automatic backfill evaluation)
// ---------------------
router.get('/me', authenticate, requireRole(['LEARNER']), async (req, res, next) => {
  try {
    const learnerId = req.user.profileId;
    if (!learnerId) {
      return res.status(400).json({ error: 'Learner profile not found.' });
    }

    const data = await evaluateAndAwardAchievements(learnerId);
    res.json({
      totalCount: data.totalCount,
      earnedCount: data.earnedCount,
      achievements: data.achievements,
      recentEarned: data.recentEarned,
      activeSchoolYear: data.activeSchoolYear,
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------
// GET /api/achievements/:learnerId
// Strict privacy guard: learners can ONLY access their own achievements
// ---------------------
router.get('/:learnerId', authenticate, requireRole(['LEARNER']), async (req, res, next) => {
  try {
    const requestedId = parseInt(req.params.learnerId, 10);
    const ownLearnerId = Number(req.user.profileId);

    if (isNaN(requestedId) || requestedId !== ownLearnerId) {
      return res.status(403).json({ error: 'You are not allowed to access another learner\'s achievements.' });
    }

    const data = await evaluateAndAwardAchievements(ownLearnerId);
    res.json({
      totalCount: data.totalCount,
      earnedCount: data.earnedCount,
      achievements: data.achievements,
      recentEarned: data.recentEarned,
      activeSchoolYear: data.activeSchoolYear,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
