import express from 'express';
import { validateStaffToken } from '../controllers/staff.controller.js';

const router = express.Router();

router.get('/validate/:token', validateStaffToken);

export default router;
