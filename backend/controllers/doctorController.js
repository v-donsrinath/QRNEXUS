const db = require('../config/db');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

// GET doctor profile
const getDoctorProfile = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT doctors.*, hospitals.name as hospital_name 
       FROM doctors 
       JOIN hospitals ON doctors.hospital_id = hospitals.id 
       WHERE doctors.id = ?`,
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GENERATE doctor QR code
const generateDoctorQR = async (req, res) => {
  try {
    const [doctor] = await db.query(
      `SELECT doctors.*, hospitals.name as hospital_name 
       FROM doctors 
       JOIN hospitals ON doctors.hospital_id = hospitals.id 
       WHERE doctors.id = ?`,
      [req.user.id]
    );

    const qrData = {
      type: 'doctor',
      doctor_id: doctor[0].id,
      name: doctor[0].name,
      specialization: doctor[0].specialization,
      mci_number: doctor[0].mci_number,
      hospital: doctor[0].hospital_name,
    };

    const qrImage = await QRCode.toDataURL(JSON.stringify(qrData));

    await db.query('UPDATE doctors SET qr_code = ? WHERE id = ?', [qrImage, req.user.id]);

    res.json({ message: 'QR code generated', qr_code: qrImage });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// TAG a patient to this doctor
const tagPatient = async (req, res) => {
  try {
    const { patient_id } = req.body;

    const [patient] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    if (patient.length === 0) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const [existing] = await db.query(
      'SELECT * FROM doctor_patient_tags WHERE doctor_id = ? AND patient_id = ? AND is_active = TRUE',
      [req.user.id, patient_id]
    );
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Patient already tagged' });
    }

    await db.query(
      'INSERT INTO doctor_patient_tags (doctor_id, patient_id) VALUES (?, ?)',
      [req.user.id, patient_id]
    );

    res.json({ message: 'Patient tagged successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// UNTAG a patient
const untagPatient = async (req, res) => {
  try {
    const { patient_id } = req.params;
    await db.query(
      'UPDATE doctor_patient_tags SET is_active = FALSE WHERE doctor_id = ? AND patient_id = ?',
      [req.user.id, patient_id]
    );
    res.json({ message: 'Patient untagged successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all tagged patients
const getTaggedPatients = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT patients.id, patients.name, patients.blood_group, 
       patients.phone, patients.email, doctor_patient_tags.tagged_at
       FROM patients
       JOIN doctor_patient_tags ON patients.id = doctor_patient_tags.patient_id
       WHERE doctor_patient_tags.doctor_id = ? AND doctor_patient_tags.is_active = TRUE`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// UPDATE patient temporary health record
const updateHealthRecord = async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { current_disease, treatment_status, prescription, followup_date, is_curable, notes } = req.body;

    // Check if patient is tagged to this doctor
    const [tag] = await db.query(
      'SELECT * FROM doctor_patient_tags WHERE doctor_id = ? AND patient_id = ? AND is_active = TRUE',
      [req.user.id, patient_id]
    );
    if (tag.length === 0) {
      return res.status(403).json({ message: 'You can only update records of your tagged patients' });
    }

    const [existing] = await db.query(
      'SELECT * FROM health_records WHERE doctor_id = ? AND patient_id = ?',
      [req.user.id, patient_id]
    );

    if (existing.length > 0) {
      await db.query(
        `UPDATE health_records SET current_disease = ?, treatment_status = ?, 
         prescription = ?, followup_date = ?, is_curable = ?, notes = ? 
         WHERE doctor_id = ? AND patient_id = ?`,
        [current_disease, treatment_status, prescription, followup_date, is_curable, notes, req.user.id, patient_id]
      );
    } else {
      await db.query(
        `INSERT INTO health_records (patient_id, doctor_id, hospital_id, current_disease, 
         treatment_status, prescription, followup_date, is_curable, notes) 
         VALUES (?, ?, (SELECT hospital_id FROM doctors WHERE id = ?), ?, ?, ?, ?, ?, ?)`,
        [patient_id, req.user.id, req.user.id, current_disease, treatment_status, prescription, followup_date, is_curable, notes]
      );
    }

    res.json({ message: 'Health record updated successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// APPROVE donation request
const approveDonation = async (req, res) => {
  try {
    const { donation_id, type } = req.body;

    if (type === 'organ') {
      await db.query('UPDATE organ_donations SET doctor_approved = TRUE, status = "approved" WHERE id = ?', [donation_id]);
    } else if (type === 'blood') {
      await db.query('UPDATE blood_donations SET status = "completed" WHERE id = ?', [donation_id]);
    }

    res.json({ message: 'Donation approved successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET patient health record (only tagged patients)
const getPatientRecord = async (req, res) => {
  try {
    const { patient_id } = req.params;

    const [tag] = await db.query(
      'SELECT * FROM doctor_patient_tags WHERE doctor_id = ? AND patient_id = ? AND is_active = TRUE',
      [req.user.id, patient_id]
    );
    if (tag.length === 0) {
      return res.status(403).json({ message: 'Access denied. Patient not tagged to you.' });
    }

    const [permanent] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    const [temporary] = await db.query(
      'SELECT * FROM health_records WHERE patient_id = ? AND doctor_id = ?',
      [patient_id, req.user.id]
    );

    res.json({
      permanent: permanent[0],
      temporary: temporary[0] || null
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = {
  getDoctorProfile,
  generateDoctorQR,
  tagPatient,
  untagPatient,
  getTaggedPatients,
  updateHealthRecord,
  approveDonation,
  getPatientRecord
};
// Doctor scans patient dynamic QR
exports.scanDynamicQR = async (req, res) => {
  const { token } = req.body;
  const doctor_id = req.user.id;

  try {
    const [qrs] = await db.query(
      `SELECT dq.*, p.name as patient_name, p.blood_group, p.phone,
       p.allergies, p.chronic_conditions, h.name as hospital_name
       FROM dynamic_qr dq
       JOIN patients p ON dq.patient_id = p.id
       JOIN hospitals h ON dq.hospital_id = h.id
       WHERE dq.token = ? AND dq.status = 'active'`,
      [token]
    );

    if (qrs.length === 0) return res.status(404).json({ message: 'QR not found or expired' });

    const qr = qrs[0];

    if (new Date() > new Date(qr.expiry_date)) {
      return res.status(400).json({ message: 'QR has expired' });
    }

    // Log scan
    await db.query(
      `INSERT INTO qr_scan_logs (qr_token, qr_type, scanned_by, scanned_by_role, scan_data) VALUES (?, 'dynamic', ?, 'doctor', ?)`,
      [token, doctor_id, JSON.stringify({ patient_name: qr.patient_name })]
    );

    res.json({
      patient: {
        name: qr.patient_name,
        blood_group: qr.blood_group,
        phone: qr.phone,
        allergies: qr.allergies,
        chronic_conditions: qr.chronic_conditions
      },
      medical: {
        current_disease: qr.current_disease,
        prescription: qr.prescription,
        conditions: qr.conditions,
        medications: qr.medications,
        next_visit_date: qr.next_visit_date
      },
      hospital: qr.hospital_name
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};