import { Router } from 'express';
import {
  changePassword,
  deleteAccount,
  login,
  me,
  register,
  updateProfile,
  updateSettings,
} from '../controllers/authController.js';
import { authMiddleware } from '../middlewares/auth.js';
import { authLimiter, sensitiveLimiter } from '../middlewares/rateLimit.js';

export const authRouter = Router();
authRouter.post('/register', authLimiter, register);
authRouter.post('/login', authLimiter, login);
authRouter.get('/me', authMiddleware, me);
authRouter.put('/profile', authMiddleware, updateProfile);
authRouter.put('/settings', authMiddleware, updateSettings);
authRouter.put('/password', authMiddleware, sensitiveLimiter, changePassword);
authRouter.delete('/account', authMiddleware, sensitiveLimiter, deleteAccount);
