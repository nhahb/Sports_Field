const express = require('express');
const router = express.Router();
const { isAdmin } = require('../middlewares/auth');
const adminController = require('../controllers/adminController');

router.get('/storedfacility', isAdmin, adminController.storedFacility);
router.get('/storedfield', isAdmin, adminController.storedField);
router.get('/userlist', isAdmin, adminController.list);
router.get('/bookinglist', isAdmin, adminController.bookinglist);
router.get('/addfacility', isAdmin, adminController.formAddFacilities);
router.post('/addfacility', isAdmin, adminController.addFacilities);
router.get('/addfield/:idfacility', isAdmin, adminController.formAddField);
router.post('/addfield/:idfacility', isAdmin, adminController.addField);
router.post('/booking/:idbooking/confirm', isAdmin, adminController.confirmBooking);
router.post('/booking/:idbooking/cancel', isAdmin, adminController.cancelBooking);
router.get('/viewfield/:idfacility', isAdmin, adminController.viewfield);
router.post('/viewfield/:idfacility', isAdmin, adminController.updatePosition);
router.get('/editfacility/:idfacility', isAdmin, adminController.edit);
router.post('/editfacility/:idfacility', isAdmin, adminController.update);
router.get('/deletefacility/:idfacility', isAdmin, adminController.delete);
router.get('/', isAdmin, adminController.admin);

module.exports = router;