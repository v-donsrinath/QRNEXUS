const bcrypt = require('bcryptjs');
const db = require('../config/db');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Email sender setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// GET all pending hospital requests
const getPendingHospitals = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM hospitals WHERE is_approved = FALSE');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// APPROVE hospital
const approveHospital = async (req, res) => {
  try {
    const { id } = req.params;
    const password = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(password, 10);

    const [hospital] = await db.query('SELECT * FROM hospitals WHERE id = ?', [id]);
    if (hospital.length === 0) {
      return res.status(404).json({ message: 'Hospital not found' });
    }

    await db.query('UPDATE hospitals SET is_approved = TRUE, password = ? WHERE id = ?', [hashedPassword, id]);

    // Send email with credentials
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: hospital[0].email,
      subject: 'QRNEXUS - Hospital Account Approved',
      html: `
        <h2>Your hospital has been approved!</h2>
        <p>Hospital: ${hospital[0].name}</p>
        <p>Email: ${hospital[0].email}</p>
        <p>Password: ${password}</p>
        <p>Login at: http://localhost:3000/hospital/login</p>
      `
    });

    res.json({ message: 'Hospital approved and credentials sent via email' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// REJECT hospital
const rejectHospital = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM hospitals WHERE id = ? AND is_approved = FALSE', [id]);
    res.json({ message: 'Hospital rejected and removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all pending doctor requests
const getPendingDoctors = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT doctors.*, hospitals.name as hospital_name 
      FROM doctors 
      JOIN hospitals ON doctors.hospital_id = hospitals.id 
      WHERE doctors.is_approved = FALSE
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// APPROVE doctor
const approveDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    const password = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(password, 10);

    const [doctor] = await db.query('SELECT * FROM doctors WHERE id = ?', [id]);
    if (doctor.length === 0) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    await db.query('UPDATE doctors SET is_approved = TRUE, password = ? WHERE id = ?', [hashedPassword, id]);

    // Send email with credentials
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: doctor[0].email,
      subject: 'QRNEXUS - Doctor Account Approved',
      html: `
        <h2>Your account has been approved!</h2>
        <p>Name: Dr. ${doctor[0].name}</p>
        <p>Email: ${doctor[0].email}</p>
        <p>Password: ${password}</p>
        <p>Login at: http://localhost:3000/doctor/login</p>
      `
    });

    res.json({ message: 'Doctor approved and credentials sent via email' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// REJECT doctor
const rejectDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM doctors WHERE id = ? AND is_approved = FALSE', [id]);
    res.json({ message: 'Doctor rejected and removed' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET all hospitals
const getAllHospitals = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, license_number, address, phone, is_approved, license_expiry FROM hospitals');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// SUSPEND hospital
const suspendHospital = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE hospitals SET is_approved = FALSE WHERE id = ?', [id]);
    res.json({ message: 'Hospital suspended successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = {
  getPendingHospitals,
  approveHospital,
  rejectHospital,
  getPendingDoctors,
  approveDoctor,
  rejectDoctor,
  getAllHospitals,
  suspendHospital
};