const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const { verifyDoctor } = require('../middleware/auth');

router.get('/profile', verifyDoctor, doctorController.getDoctorProfile);
router.get('/patients', verifyDoctor, doctorController.getTaggedPatients);
router.post('/tag-patient', verifyDoctor, doctorController.tagPatient);
router.delete('/untag-patient/:patient_id', verifyDoctor, doctorController.untagPatient);
router.put('/health-record/:patient_id', verifyDoctor, doctorController.updateHealthRecord);
router.get('/generate-qr', verifyDoctor, doctorController.generateDoctorQR);

module.exports = router;