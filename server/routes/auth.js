const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.get('/viewfield/:idfacility', authController.viewfield);
router.get('/', authController.index);
router.get('/login', authController.login);
router.post('/login', authController.loginPost);
router.get('/logout', authController.logout);
router.get('/register', authController.register);
router.post('/register', authController.registerPost);
router.get('/api/bookings', authController.apibookings);

module.exports = router;