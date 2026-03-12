const db = require('../config/db');
const bcrypt = require('bcryptjs');

// REGISTER hospital request (before admin approval)
const registerHospital = async (req, res) => {
  try {
    const { name, email, license_number, address, phone, specializations, license_expiry } = req.body;

    const [existing] = await db.query('SELECT * FROM hospitals WHERE email = ? OR license_number = ?', [email, license_number]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Hospital already registered with this email or license' });
    }

    await db.query(
      'INSERT INTO hospitals (name, email, password, license_number, address, phone, specializations, license_expiry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, 'pending', license_number, address, phone, specializations, license_expiry]
    );

    res.status(201).json({ message: 'Hospital registration request submitted. Wait for admin approval.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET hospital profile
const getHospitalProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, license_number, address, phone, specializations, license_expiry FROM hospitals WHERE id = ?',
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// NOMINATE a doctor (hospital nominates, admin approves)
const nominateDoctor = async (req, res) => {
  try {
    const { name, email, mci_number, specialization, phone } = req.body;

    const [existing] = await db.query('SELECT * FROM doctors WHERE email = ? OR mci_number = ?', [email, mci_number]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Doctor already registered with this email or MCI number' });
    }

    await db.query(
      'INSERT INTO doctors (hospital_id, name, email, password, mci_number, specialization, phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, name, email, 'pending', mci_number, specialization, phone]
    );

    res.status(201).json({ message: 'Doctor nomination submitted. Wait for admin approval.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all doctors in this hospital
const getHospitalDoctors = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, mci_number, specialization, phone, is_approved FROM doctors WHERE hospital_id = ?',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all patients in this hospital
const getHospitalPatients = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT DISTINCT patients.id, patients.name, patients.blood_group, 
      patients.phone, patients.email, health_records.treatment_status
      FROM patients
      JOIN health_records ON patients.id = health_records.patient_id
      WHERE health_records.hospital_id = ?
    `, [req.user.id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ENROLL a new patient into hospital system
const enrollPatient = async (req, res) => {
  try {
    const { patient_id, doctor_id, current_disease, treatment_status, prescription, followup_date, is_curable } = req.body;

    await db.query(
      'INSERT INTO health_records (patient_id, doctor_id, hospital_id, current_disease, treatment_status, prescription, followup_date, is_curable) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [patient_id, doctor_id, req.user.id, current_disease, treatment_status, prescription, followup_date, is_curable]
    );

    res.status(201).json({ message: 'Patient enrolled successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// REGISTER deceased body
const registerDeceased = async (req, res) => {
  try {
    const { name, age, cause_of_death, assigned_to, next_of_kin_consent } = req.body;
    const { v4: uuidv4 } = require('uuid');
    const token = uuidv4();

    await db.query(
      'INSERT INTO deceased (hospital_id, name, age, cause_of_death, assigned_to, next_of_kin_consent, qr_token) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, name, age, cause_of_death, assigned_to, next_of_kin_consent, token]
    );

    res.status(201).json({ message: 'Deceased registered successfully', qr_token: token });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all deceased in this hospital
const getDeceased = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM deceased WHERE hospital_id = ?', [req.user.id]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// CONFIRM cremation → erase QR
const confirmCremation = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query(
      'UPDATE deceased SET cremation_status = TRUE, qr_status = "erased", completed_at = NOW() WHERE id = ? AND hospital_id = ?',
      [id, req.user.id]
    );
    res.json({ message: 'Cremation confirmed and QR code erased permanently' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// SCAN patient QR (appointment/donation)
const scanPatientQR = async (req, res) => {
  try {
    const { token } = req.body;

    const [rows] = await db.query('SELECT * FROM qr_codes WHERE token = ? AND status = "active"', [token]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'QR code is invalid, already used, or expired' });
    }

    const qr = rows[0];

    // Mark QR as used
    await db.query('UPDATE qr_codes SET status = "used", scanned_by = ?, scanned_at = NOW() WHERE token = ?', [req.user.id, token]);

    res.json({ message: 'QR scanned successfully', data: qr.data, type: qr.type });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};const generateDynamicQR = async (req, res) => {
  const { patient_id, doctor_id, current_disease, prescription, conditions, medications, next_visit_date } = req.body;
  const hospital_id = req.user.id;
  try {
    const { v4: uuidv4 } = require('uuid');
    const QRCode = require('qrcode');
    const token = uuidv4();
    const nextVisit = new Date(next_visit_date);
    const expiry = new Date(nextVisit);
    expiry.setDate(expiry.getDate() + 7);
    const [patients] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    const [doctors] = await db.query('SELECT * FROM doctors WHERE id = ?', [doctor_id]);
    const [hospitals] = await db.query('SELECT * FROM hospitals WHERE id = ?', [hospital_id]);
    if (patients.length === 0) return res.status(404).json({ message: 'Patient not found' });
    const patient = patients[0];
    const doctor = doctors[0];
    const hospital = hospitals[0];
    const qrData = {
      type: 'dynamic_health', token,
      patient: { id: patient.id, name: patient.name, blood_group: patient.blood_group, phone: patient.phone, allergies: patient.allergies, chronic_conditions: patient.chronic_conditions, emergency_contact: patient.emergency_contact },
      doctor: { name: doctor?.name, specialization: doctor?.specialization, mci_number: doctor?.mci_number },
      hospital: { name: hospital?.name, address: hospital?.address, phone: hospital?.phone },
      medical: { current_disease, prescription, conditions, medications, visit_date: new Date().toISOString().split('T')[0], next_visit_date, expiry_date: expiry.toISOString().split('T')[0] }
    };
    const qrImage = await QRCode.toDataURL(JSON.stringify(qrData), { width: 400 });
    await db.query(
      'INSERT INTO dynamic_qr (patient_id, doctor_id, hospital_id, token, qr_image, prescription, current_disease, conditions, medications, visit_date, next_visit_date, expiry_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)',
      [patient_id, doctor_id, hospital_id, token, qrImage, prescription, current_disease, conditions, medications, next_visit_date, expiry.toISOString().split('T')[0]]
    );
    res.json({ message: 'Dynamic QR generated!', token, qr_image: qrImage, expiry_date: expiry.toISOString().split('T')[0], patient_name: patient.name });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const scanDynamicQR = async (req, res) => {
  const { token } = req.body;
  const hospital_id = req.user.id;
  try {
    const [qrs] = await db.query(
      `SELECT dq.*, p.name as patient_name, p.blood_group, p.phone, p.email, p.allergies, p.chronic_conditions, p.emergency_contact, d.name as doctor_name, d.specialization, h.name as hospital_name
       FROM dynamic_qr dq
       JOIN patients p ON dq.patient_id = p.id
       JOIN doctors d ON dq.doctor_id = d.id
       JOIN hospitals h ON dq.hospital_id = h.id
       WHERE dq.token = ?`, [token]
    );
    if (qrs.length === 0) return res.status(404).json({ message: 'QR not found' });
    const qr = qrs[0];
    if (new Date() > new Date(qr.expiry_date)) return res.status(400).json({ message: 'QR code has expired' });
    await db.query('INSERT INTO qr_scan_logs (qr_token, qr_type, scanned_by, scanned_by_role, scan_data) VALUES (?, "dynamic", ?, "hospital", ?)',
      [token, hospital_id, JSON.stringify({ patient_name: qr.patient_name })]);
    res.json({
      message: 'QR scanned successfully',
      data: {
        patient: { name: qr.patient_name, blood_group: qr.blood_group, phone: qr.phone, email: qr.email, allergies: qr.allergies, chronic_conditions: qr.chronic_conditions, emergency_contact: qr.emergency_contact },
        medical: { current_disease: qr.current_disease, prescription: qr.prescription, conditions: qr.conditions, medications: qr.medications, visit_date: qr.visit_date, next_visit_date: qr.next_visit_date, expiry_date: qr.expiry_date },
        doctor: { name: qr.doctor_name, specialization: qr.specialization },
        hospital: { name: qr.hospital_name }
      }
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const getDynamicQRs = async (req, res) => {
  const hospital_id = req.user.id;
  try {
    const [qrs] = await db.query(
      `SELECT dq.*, p.name as patient_name, d.name as doctor_name FROM dynamic_qr dq JOIN patients p ON dq.patient_id = p.id JOIN doctors d ON dq.doctor_id = d.id WHERE dq.hospital_id = ? ORDER BY dq.created_at DESC`,
      [hospital_id]
    );
    res.json(qrs);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

module.exports = {
  registerHospital,
  getProfile: getHospitalProfile,
  nominateDoctor,
  getDoctors: getHospitalDoctors,
  getPatients: getHospitalPatients,
  enrollPatient,
  registerDeceased,
  getDeceased,
  confirmCremation,
  scanQR: scanPatientQR,
  generateDynamicQR,
  scanDynamicQR,
  getDynamicQRs
};