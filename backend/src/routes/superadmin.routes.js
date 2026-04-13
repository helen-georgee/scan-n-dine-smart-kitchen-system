import express from 'express';
import { protect, restrictTo } from '../middleware/auth.js';
import * as superadminController from '../controllers/superadmin.controller.js';

const router = express.Router();

// All routes require super_admin privileges
router.use(protect);
router.use(restrictTo('super_admin'));

// Restaurant Management
router.get('/restaurants', superadminController.getAllRestaurants);
router.post('/restaurants', superadminController.createRestaurant);
router.get('/restaurants/:restaurantId/details', superadminController.getRestaurantDetails);
router.patch('/restaurants/:restaurantId', superadminController.updateRestaurant);
router.delete('/restaurants/:restaurantId', superadminController.deleteRestaurant);

// Admin Management
router.get('/users', superadminController.getAllUsers);
router.post('/users', superadminController.createUser); // Mainly for creating admins

export default router;
