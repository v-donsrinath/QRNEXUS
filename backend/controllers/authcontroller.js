const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
require('dotenv').config();

// Generate JWT Token
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// ADMIN LOGIN
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.query('SELECT * FROM admins WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    const admin = rows[0];
    const isMatch = await bcrypt.compare(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = generateToken(admin.id, 'admin');
    res.json({ message: 'Admin login successful', token, role: 'admin', name: admin.name });

  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// HOSPITAL LOGIN
const hospitalLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.query('SELECT * FROM hospitals WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    const hospital = rows[0];
    if (!hospital.is_approved) {
      return res.status(403).json({ message: 'Hospital not approved by admin yet' });
    }

    const isMatch = await bcrypt.compare(password, hospital.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = generateToken(hospital.id, 'hospital');
    res.json({ message: 'Hospital login successful', token, role: 'hospital', name: hospital.name });

  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// DOCTOR LOGIN
const doctorLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.query('SELECT * FROM doctors WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    const doctor = rows[0];
    if (!doctor.is_approved) {
      return res.status(403).json({ message: 'Doctor not approved by admin yet' });
    }

    const isMatch = await bcrypt.compare(password, doctor.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = generateToken(doctor.id, 'doctor');
    res.json({ message: 'Doctor login successful', token, role: 'doctor', name: doctor.name });

  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PATIENT REGISTER
const patientRegister = async (req, res) => {
  try {
    const { name, email, password, phone, aadhaar, blood_group, date_of_birth, address, allergies, chronic_conditions, emergency_contact } = req.body;

    // Check if patient exists
    const [existing] = await db.query('SELECT * FROM patients WHERE email = ? OR phone = ? OR aadhaar = ?', [email, phone, aadhaar]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Patient already exists with this email, phone or aadhaar' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await db.query(
      'INSERT INTO patients (name, email, password, phone, aadhaar, blood_group, date_of_birth, address, allergies, chronic_conditions, emergency_contact) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email, hashedPassword, phone, aadhaar, blood_group, date_of_birth, address, allergies, chronic_conditions, emergency_contact]
    );

    res.status(201).json({ message: 'Patient registered successfully' });

  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// PATIENT LOGIN
const patientLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.query('SELECT * FROM patients WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    const patient = rows[0];
    const isMatch = await bcrypt.compare(password, patient.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = generateToken(patient.id, 'patient');
    res.json({ message: 'Patient login successful', token, role: 'patient', name: patient.name });

  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = { adminLogin, hospitalLogin, doctorLogin, patientRegister, patientLogin };