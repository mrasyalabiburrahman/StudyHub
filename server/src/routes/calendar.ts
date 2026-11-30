import { Router } from 'express';
import {
  createOrRotateCalendarToken,
  getCalendarStatus,
  getPublicCalendar,
  revokeCalendarToken,
} from '../controllers/calendarController.js';
import { authMiddleware } from '../middlewares/auth.js';

export const calendarRouter = Router();

// Publik: langganan kalender memakai token rahasia di URL.
calendarRouter.get('/:token.ics', getPublicCalendar);

// Terproteksi: kelola token kalender.
calendarRouter.use(authMiddleware);
calendarRouter.get('/status', getCalendarStatus);
calendarRouter.post('/token', createOrRotateCalendarToken);
calendarRouter.delete('/token', revokeCalendarToken);
