const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { generateClassCode } = require('../utils/generateCode');

async function createTeacher(req, res) {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    const [existing] = await pool.query('SELECT id FROM teachers WHERE email = ?', [email.trim().toLowerCase()]);
    if (existing.length) {
      return res.status(409).json({ message: 'A teacher with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO teachers (name, email, password_hash, created_by) VALUES (?, ?, ?, ?)',
      [name.trim(), email.trim().toLowerCase(), passwordHash, req.user.id]
    );

    res.status(201).json({
      message: 'Teacher account created.',
      teacher: { id: result.insertId, name: name.trim(), email: email.trim().toLowerCase() },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create teacher account.' });
  }
}

async function listTeachers(req, res) {
  try {
    const [teachers] = await pool.query(
      `SELECT t.id, t.name, t.email, t.is_active, t.created_at,
              COUNT(DISTINCT c.id) AS classroom_count
       FROM teachers t
       LEFT JOIN classrooms c ON c.teacher_id = t.id
       GROUP BY t.id
       ORDER BY t.created_at DESC`
    );
    res.json({ teachers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load teachers.' });
  }
}

async function createClassroom(req, res) {
  try {
    const { name, subject, section, teacherId } = req.body;
    if (!name || !teacherId) {
      return res.status(400).json({ message: 'Classroom name and teacher are required.' });
    }

    const [teachers] = await pool.query('SELECT id FROM teachers WHERE id = ?', [teacherId]);
    if (!teachers.length) {
      return res.status(404).json({ message: 'Selected teacher does not exist.' });
    }

    const classCode = await generateClassCode(pool);
    const [result] = await pool.query(
      'INSERT INTO classrooms (name, subject, section, class_code, teacher_id, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), subject || null, section || null, classCode, teacherId, req.user.id]
    );

    res.status(201).json({
      message: 'Classroom created.',
      classroom: { id: result.insertId, name: name.trim(), subject, section, classCode, teacherId },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create classroom.' });
  }
}

async function listClassrooms(req, res) {
  try {
    const [classrooms] = await pool.query(
      `SELECT c.id, c.name, c.subject, c.section, c.class_code, c.is_active, c.created_at,
              t.id AS teacher_id, t.name AS teacher_name,
              COUNT(DISTINCT s.id) AS student_count
       FROM classrooms c
       JOIN teachers t ON t.id = c.teacher_id
       LEFT JOIN students s ON s.classroom_id = c.id
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    );
    res.json({ classrooms });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load classrooms.' });
  }
}

async function getStats(req, res) {
  try {
    const [[{ teacherCount }]] = await pool.query('SELECT COUNT(*) AS teacherCount FROM teachers');
    const [[{ classroomCount }]] = await pool.query('SELECT COUNT(*) AS classroomCount FROM classrooms');
    const [[{ studentCount }]] = await pool.query('SELECT COUNT(*) AS studentCount FROM students');
    const [[{ taskCount }]] = await pool.query('SELECT COUNT(*) AS taskCount FROM tasks');
    const [[{ submissionCount }]] = await pool.query('SELECT COUNT(*) AS submissionCount FROM submissions');
    const [[{ avgScore }]] = await pool.query(
      "SELECT AVG(ai_score) AS avgScore FROM submissions WHERE status = 'analyzed'"
    );

    res.json({
      teacherCount,
      classroomCount,
      studentCount,
      taskCount,
      submissionCount,
      avgScore: avgScore ? Number(avgScore).toFixed(1) : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load stats.' });
  }
}

async function toggleTeacherActive(req, res) {
  try {
    const { id } = req.params;
    await pool.query('UPDATE teachers SET is_active = NOT is_active WHERE id = ?', [id]);
    res.json({ message: 'Teacher status updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not update teacher status.' });
  }
}

module.exports = {
  createTeacher,
  listTeachers,
  createClassroom,
  listClassrooms,
  getStats,
  toggleTeacherActive,
};
