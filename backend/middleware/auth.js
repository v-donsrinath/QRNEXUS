const jwt = require('jsonwebtoken');
require('dotenv').config();

const verifyToken = (req, res, next) => {
  const token = req.headers['authorization'];

  if (!token) {
    return res.status(403).json({ message: 'No token provided' });
  }

  const bearerToken = token.split(' ')[1];

  jwt.verify(bearerToken, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
};

const verifyAdmin = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role === 'admin') {
      next();
    } else {
      res.status(403).json({ message: 'Admin access required' });
    }
  });
};

const verifyHospital = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role === 'hospital') {
      next();
    } else {
      res.status(403).json({ message: 'Hospital access required' });
    }
  });
};

const verifyDoctor = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role === 'doctor') {
      next();
    } else {
      res.status(403).json({ message: 'Doctor access required' });
    }
  });
};

const verifyPatient = (req, res, next) => {
  verifyToken(req, res, () => {
    if (req.user.role === 'patient') {
      next();
    } else {
      res.status(403).json({ message: 'Patient access required' });
    }
  });
};

module.exports = { verifyToken, verifyAdmin, verifyHospital, verifyDoctor, verifyPatient };