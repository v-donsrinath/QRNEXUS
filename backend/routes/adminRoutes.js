const express = require('express');
const router = express.Router();
const { verifyAdmin } = require('../middleware/auth');
const {
  getPendingHospitals,
  approveHospital,
  rejectHospital,
  getPendingDoctors,
  approveDoctor,
  rejectDoctor,
  getAllHospitals,
  suspendHospital
} = require('../controllers/admincontroller');

router.get('/hospitals/pending', verifyAdmin, getPendingHospitals);
router.put('/hospitals/approve/:id', verifyAdmin, approveHospital);
router.delete('/hospitals/reject/:id', verifyAdmin, rejectHospital);
router.get('/doctors/pending', verifyAdmin, getPendingDoctors);
router.put('/doctors/approve/:id', verifyAdmin, approveDoctor);
router.delete('/doctors/reject/:id', verifyAdmin, rejectDoctor);
router.get('/hospitals', verifyAdmin, getAllHospitals);
router.put('/hospitals/suspend/:id', verifyAdmin, suspendHospital);

module.exports = router;