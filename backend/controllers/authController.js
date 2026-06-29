const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { signToken } = require('../utils/jwt');

// ---------------------------------------------------------------------------
// ADMIN LOGIN
// ---------------------------------------------------------------------------
async function adminLogin(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const [rows] = await pool.query('SELECT * FROM admins WHERE email = ?', [email.trim().toLowerCase()]);
    const admin = rows[0];
    if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken({ id: admin.id, role: 'admin', name: admin.name });
    res.json({ token, user: { id: admin.id, name: admin.name, email: admin.email, role: 'admin' } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
}

// ---------------------------------------------------------------------------
// TEACHER LOGIN
// ---------------------------------------------------------------------------
async function teacherLogin(req, res) {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const [rows] = await pool.query('SELECT * FROM teachers WHERE email = ?', [email.trim().toLowerCase()]);
    const teacher = rows[0];
    if (!teacher || !teacher.is_active || !(await bcrypt.compare(password, teacher.password_hash))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken({ id: teacher.id, role: 'teacher', name: teacher.name });
    res.json({ token, user: { id: teacher.id, name: teacher.name, email: teacher.email, role: 'teacher' } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
}

// ---------------------------------------------------------------------------
// STUDENT REGISTER
// A student registers with: name + classroom join code + a new password.
// ---------------------------------------------------------------------------
async function studentRegister(req, res) {
  try {
    const { name, classCode, password } = req.body;
    if (!name || !classCode || !password) {
      return res.status(400).json({ message: 'Name, classroom code, and password are all required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const [classrooms] = await pool.query(
      'SELECT * FROM classrooms WHERE class_code = ? AND is_active = 1',
      [classCode.trim().toUpperCase()]
    );
    const classroom = classrooms[0];
    if (!classroom) {
      return res.status(404).json({ message: 'No classroom found with that code. Double-check it with your teacher.' });
    }

    const [existing] = await pool.query(
      'SELECT id FROM students WHERE name = ? AND classroom_id = ?',
      [name.trim(), classroom.id]
    );
    if (existing.length) {
      return res.status(409).json({
        message: 'A student with this name has already registered in this classroom. If that is you, please log in instead.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO students (name, password_hash, classroom_id) VALUES (?, ?, ?)',
      [name.trim(), passwordHash, classroom.id]
    );

    const token = signToken({ id: result.insertId, role: 'student', name: name.trim(), classroomId: classroom.id });
    res.status(201).json({
      token,
      user: { id: result.insertId, name: name.trim(), role: 'student', classroomId: classroom.id, classroomName: classroom.name },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
}

// ---------------------------------------------------------------------------
// STUDENT LOGIN
// Classroom code + name + password — the code disambiguates students who
// share a name in different classrooms and mirrors how they registered.
// ---------------------------------------------------------------------------
async function studentLogin(req, res) {
  try {
    const { name, classCode, password } = req.body;
    if (!name || !classCode || !password) {
      return res.status(400).json({ message: 'Name, classroom code, and password are all required.' });
    }

    const [classrooms] = await pool.query('SELECT * FROM classrooms WHERE class_code = ?', [classCode.trim().toUpperCase()]);
    const classroom = classrooms[0];
    if (!classroom) {
      return res.status(404).json({ message: 'No classroom found with that code.' });
    }

    const [students] = await pool.query(
      'SELECT * FROM students WHERE name = ? AND classroom_id = ?',
      [name.trim(), classroom.id]
    );
    const student = students[0];
    if (!student || !student.is_active || !(await bcrypt.compare(password, student.password_hash))) {
      return res.status(401).json({ message: 'Invalid name, classroom code, or password.' });
    }

    const token = signToken({ id: student.id, role: 'student', name: student.name, classroomId: classroom.id });
    res.json({
      token,
      user: { id: student.id, name: student.name, role: 'student', classroomId: classroom.id, classroomName: classroom.name },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
}

module.exports = { adminLogin, teacherLogin, studentRegister, studentLogin };
