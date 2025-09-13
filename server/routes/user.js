const express = require('express');
const router = express.Router();
const { isUser } = require('../middlewares/auth');
const userController = require('../controllers/userController');

router.get('/viewfield/:idfacility', isUser, userController.viewfield);
router.post('/booking/:idbooking/cancel', isUser, userController.cancelbooking);
router.get('/booking/:idfacility', isUser, userController.formbooking);
router.post('/booking/:idfacility', isUser, userController.booking);
router.get('/bookinglist', isUser, userController.bookinglist);
router.post('/cancelmatch/:idmatch', isUser, userController.cancelmatch);
router.post('/cancelfindmatch/:idmatch', isUser, userController.cancelfindmatch);
router.post('/findopponent/:idmatch', isUser, userController.joinmatch);
router.get('/findopponent', isUser, userController.findopponent);
router.post('/findopponent', isUser, userController.postfindopponent);
router.get('/', isUser, userController.user);
router.post('/', isUser, userController.findroom);

module.exports = router;