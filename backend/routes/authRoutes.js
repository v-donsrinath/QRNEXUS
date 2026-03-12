const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/admin/login', authController.adminLogin);
router.post('/hospital/login', authController.hospitalLogin);
router.post('/doctor/login', authController.doctorLogin);
router.post('/patient/register', authController.patientRegister);
router.post('/patient/login', authController.patientLogin);

module.exports = router;