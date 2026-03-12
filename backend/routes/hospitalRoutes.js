const express = require('express');
const router = express.Router();
const hospitalController = require('../controllers/hospitalController');
const { verifyHospital } = require('../middleware/auth');

router.post('/register', hospitalController.registerHospital);
router.get('/profile', verifyHospital, hospitalController.getProfile);
router.post('/nominate-doctor', verifyHospital, hospitalController.nominateDoctor);
router.get('/doctors', verifyHospital, hospitalController.getDoctors);
router.get('/patients', verifyHospital, hospitalController.getPatients);
router.post('/deceased/register', verifyHospital, hospitalController.registerDeceased);
router.get('/deceased', verifyHospital, hospitalController.getDeceased);
router.put('/deceased/cremation/:id', verifyHospital, hospitalController.confirmCremation);
router.post('/scan-qr', verifyHospital, hospitalController.scanQR);
router.post('/generate-dynamic-qr', verifyHospital, hospitalController.generateDynamicQR);
router.post('/scan-dynamic-qr', verifyHospital, hospitalController.scanDynamicQR);
router.get('/dynamic-qrs', verifyHospital, hospitalController.getDynamicQRs);

module.exports = router;