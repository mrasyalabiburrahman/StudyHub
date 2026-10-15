import { Router } from 'express';
import { getLinkToken, getStatus, removeBot, saveBot, testBot, unlink } from '../controllers/telegramController.js';
import { authMiddleware } from '../middlewares/auth.js';

export const telegramRouter = Router();
telegramRouter.use(authMiddleware);
telegramRouter.get('/link-token', getLinkToken);
telegramRouter.get('/status', getStatus);
telegramRouter.post('/unlink', unlink);
telegramRouter.post('/bot', saveBot);
telegramRouter.delete('/bot', removeBot);
telegramRouter.post('/bot/test', testBot);
