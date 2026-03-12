const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const { verifyPatient } = require('../middleware/auth');

router.get('/profile', verifyPatient, patientController.getPatientProfile);
router.get('/hospitals', verifyPatient, patientController.getNearbyHospitals);
router.get('/appointments', verifyPatient, patientController.getMyAppointments);
router.get('/health-records', verifyPatient, patientController.getMyHealthRecords);
router.get('/doctors', verifyPatient, patientController.getDoctorsBySpecialization);
router.post('/qr/appointment', verifyPatient, patientController.generateAppointmentQR);
router.post('/qr/blood-donation', verifyPatient, patientController.generateBloodDonationQR);
router.post('/qr/organ-donation', verifyPatient, patientController.generateOrganDonationQR);
router.put('/profile', verifyPatient, patientController.updatePatientProfile);

module.exports = router;