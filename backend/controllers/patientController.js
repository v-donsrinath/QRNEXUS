const db = require('../config/db');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

// GET patient profile
const getPatientProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, email, phone, blood_group, date_of_birth, address, allergies, chronic_conditions, is_organ_donor, is_blood_donor, emergency_contact FROM patients WHERE id = ?',
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// UPDATE patient profile
const updatePatientProfile = async (req, res) => {
  try {
    const { address, allergies, chronic_conditions, emergency_contact, is_organ_donor, is_blood_donor } = req.body;

    await db.query(
      `UPDATE patients SET address = ?, allergies = ?, chronic_conditions = ?, 
       emergency_contact = ?, is_organ_donor = ?, is_blood_donor = ? WHERE id = ?`,
      [address, allergies, chronic_conditions, emergency_contact, is_organ_donor, is_blood_donor, req.user.id]
    );

    res.json({ message: 'Profile updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET patient health records (only from tagged doctors)
const getMyHealthRecords = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT health_records.*, doctors.name as doctor_name, 
       doctors.specialization, hospitals.name as hospital_name
       FROM health_records
       JOIN doctors ON health_records.doctor_id = doctors.id
       JOIN hospitals ON health_records.hospital_id = hospitals.id
       JOIN doctor_patient_tags ON doctor_patient_tags.doctor_id = health_records.doctor_id
       WHERE health_records.patient_id = ? AND doctor_patient_tags.patient_id = ? 
       AND doctor_patient_tags.is_active = TRUE`,
      [req.user.id, req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET nearby hospitals
const getNearbyHospitals = async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT id, name, address, phone, specializations FROM hospitals WHERE is_approved = TRUE'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET doctors by specialization
const getDoctorsBySpecialization = async (req, res) => {
  try {
    const { specialization } = req.query;
    const [rows] = await db.query(
      `SELECT doctors.id, doctors.name, doctors.specialization, 
       doctors.phone, hospitals.name as hospital_name
       FROM doctors
       JOIN hospitals ON doctors.hospital_id = hospitals.id
       WHERE doctors.is_approved = TRUE AND doctors.specialization LIKE ?`,
      [`%${specialization}%`]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GENERATE appointment QR (one time scan)
const generateAppointmentQR = async (req, res) => {
  try {
    const { doctor_id, hospital_id, appointment_date } = req.body;
    const token = uuidv4();

    const qrData = {
      type: 'appointment',
      token,
      patient_id: req.user.id,
      doctor_id,
      hospital_id,
      appointment_date
    };

    const qrImage = await QRCode.toDataURL(JSON.stringify(qrData));

    // Save appointment
    await db.query(
      'INSERT INTO appointments (patient_id, doctor_id, hospital_id, appointment_date, qr_token) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, doctor_id, hospital_id, appointment_date, token]
    );

    // Save QR token
    await db.query(
      'INSERT INTO qr_codes (token, type, generated_by, generated_by_role, data) VALUES (?, "appointment", ?, "patient", ?)',
      [token, req.user.id, JSON.stringify(qrData)]
    );

    res.json({ message: 'Appointment QR generated', qr_code: qrImage, token });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GENERATE blood donation QR (one time scan)
const generateBloodDonationQR = async (req, res) => {
  try {
    const { hospital_id } = req.body;
    const token = uuidv4();

    const [patient] = await db.query('SELECT blood_group FROM patients WHERE id = ?', [req.user.id]);

    const qrData = {
      type: 'blood_donation',
      token,
      patient_id: req.user.id,
      hospital_id,
      blood_group: patient[0].blood_group
    };

    const qrImage = await QRCode.toDataURL(JSON.stringify(qrData));

    await db.query(
      'INSERT INTO blood_donations (patient_id, hospital_id, blood_group, qr_token) VALUES (?, ?, ?, ?)',
      [req.user.id, hospital_id, patient[0].blood_group, token]
    );

    await db.query(
      'INSERT INTO qr_codes (token, type, generated_by, generated_by_role, data) VALUES (?, "blood_donation", ?, "patient", ?)',
      [token, req.user.id, JSON.stringify(qrData)]
    );

    res.json({ message: 'Blood donation QR generated', qr_code: qrImage, token });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GENERATE organ donation QR (one time scan)
const generateOrganDonationQR = async (req, res) => {
  try {
    const { hospital_id, doctor_id, organ_type } = req.body;
    const token = uuidv4();

    const qrData = {
      type: 'organ_donation',
      token,
      patient_id: req.user.id,
      hospital_id,
      doctor_id,
      organ_type
    };

    const qrImage = await QRCode.toDataURL(JSON.stringify(qrData));

    await db.query(
      'INSERT INTO organ_donations (patient_id, doctor_id, hospital_id, organ_type, qr_token, patient_consent) VALUES (?, ?, ?, ?, ?, TRUE)',
      [req.user.id, doctor_id, hospital_id, organ_type, token]
    );

    await db.query(
      'INSERT INTO qr_codes (token, type, generated_by, generated_by_role, data) VALUES (?, "organ_donation", ?, "patient", ?)',
      [token, req.user.id, JSON.stringify(qrData)]
    );

    res.json({ message: 'Organ donation QR generated', qr_code: qrImage, token });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// SCAN doctor QR (only if tagged)
const scanDoctorQR = async (req, res) => {
  try {
    const { doctor_id } = req.body;

    // Check if patient is tagged to this doctor
    const [tag] = await db.query(
      'SELECT * FROM doctor_patient_tags WHERE doctor_id = ? AND patient_id = ? AND is_active = TRUE',
      [doctor_id, req.user.id]
    );
    if (tag.length === 0) {
      return res.status(403).json({ message: 'Access denied. You are not tagged to this doctor.' });
    }

    // Get doctor permanent info
    const [doctor] = await db.query(
      `SELECT doctors.id, doctors.name, doctors.specialization, doctors.mci_number,
       hospitals.name as hospital_name, doctors.qr_code
       FROM doctors
       JOIN hospitals ON doctors.hospital_id = hospitals.id
       WHERE doctors.id = ?`,
      [doctor_id]
    );

    // Get patient temporary health record from this doctor
    const [healthRecord] = await db.query(
      'SELECT * FROM health_records WHERE doctor_id = ? AND patient_id = ?',
      [doctor_id, req.user.id]
    );

    res.json({
      permanent: {
        doctor_name: doctor[0].name,
        specialization: doctor[0].specialization,
        mci_number: doctor[0].mci_number,
        hospital: doctor[0].hospital_name
      },
      temporary: healthRecord[0] || null
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET my appointments
const getMyAppointments = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT appointments.*, doctors.name as doctor_name, 
       hospitals.name as hospital_name
       FROM appointments
       JOIN doctors ON appointments.doctor_id = doctors.id
       JOIN hospitals ON appointments.hospital_id = hospitals.id
       WHERE appointments.patient_id = ?`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = {
  getPatientProfile,
  updatePatientProfile,
  getMyHealthRecords,
  getNearbyHospitals,
  getDoctorsBySpecialization,
  generateAppointmentQR,
  generateBloodDonationQR,
  generateOrganDonationQR,
  scanDoctorQR,
  getMyAppointments
};
// Get patient dynamic QRs
exports.getDynamicQRs = async (req, res) => {
  const patient_id = req.user.id;
  try {
    const [qrs] = await db.query(
      `SELECT dq.*, d.name as doctor_name, d.specialization, h.name as hospital_name
       FROM dynamic_qr dq
       JOIN doctors d ON dq.doctor_id = d.id
       JOIN hospitals h ON dq.hospital_id = h.id
       WHERE dq.patient_id = ?
       ORDER BY dq.created_at DESC`,
      [patient_id]
    );
    res.json(qrs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Patient scans their own QR
exports.scanMyQR = async (req, res) => {
  const { token } = req.body;
  const patient_id = req.user.id;

  try {
    const [qrs] = await db.query(
      `SELECT dq.*, d.name as doctor_name, d.specialization, h.name as hospital_name
       FROM dynamic_qr dq
       JOIN doctors d ON dq.doctor_id = d.id
       JOIN hospitals h ON dq.hospital_id = h.id
       WHERE dq.token = ? AND dq.patient_id = ?`,
      [token, patient_id]
    );

    if (qrs.length === 0) return res.status(404).json({ message: 'QR not found' });

    const qr = qrs[0];

    // Log scan
    await db.query(
      `INSERT INTO qr_scan_logs (qr_token, qr_type, scanned_by, scanned_by_role, scan_data) VALUES (?, 'dynamic', ?, 'patient', ?)`,
      [token, patient_id, JSON.stringify({ action: 'patient_self_scan' })]
    );

    res.json(qr);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};