const { pool } = require('../config/db');
const { buildClassroomReport } = require('../services/pdfService');
const { analyzeTextSubmission, analyzeImageSubmission } = require('../services/groqService');
const { fileToBase64DataUrl } = require('../services/fileTextExtractor');

async function getMyClassrooms(req, res) {
  try {
    const [classrooms] = await pool.query(
      `SELECT c.id, c.name, c.subject, c.section, c.class_code, c.created_at,
              COUNT(DISTINCT s.id) AS student_count,
              COUNT(DISTINCT t.id) AS task_count
       FROM classrooms c
       LEFT JOIN students s ON s.classroom_id = c.id
       LEFT JOIN tasks t ON t.classroom_id = c.id
       WHERE c.teacher_id = ?
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({ classrooms });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load your classrooms.' });
  }
}

async function ensureOwnsClassroom(classroomId, teacherId) {
  const [rows] = await pool.query('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ?', [classroomId, teacherId]);
  return rows[0] || null;
}

async function createTask(req, res) {
  try {
    const { classroomId } = req.params;
    const { title, description, instructions, maxScore, dueDate, taskDate } = req.body;

    const classroom = await ensureOwnsClassroom(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ message: 'Classroom not found.' });

    if (!title) return res.status(400).json({ message: 'Task title is required.' });

    const [result] = await pool.query(
      `INSERT INTO tasks (classroom_id, teacher_id, title, description, instructions, max_score, due_date, task_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_DATE))`,
      [classroomId, req.user.id, title.trim(), description || null, instructions || null, maxScore || 100, dueDate || null, taskDate || null]
    );

    res.status(201).json({ message: 'Task posted.', taskId: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not create task.' });
  }
}

async function getClassroomTasks(req, res) {
  try {
    const { classroomId } = req.params;
    const classroom = await ensureOwnsClassroom(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ message: 'Classroom not found.' });

    const [tasks] = await pool.query(
      `SELECT t.*,
              COUNT(DISTINCT sub.id) AS submission_count,
              (SELECT COUNT(*) FROM students WHERE classroom_id = t.classroom_id) AS student_count
       FROM tasks t
       LEFT JOIN submissions sub ON sub.task_id = t.id
       WHERE t.classroom_id = ?
       GROUP BY t.id
       ORDER BY t.task_date DESC, t.created_at DESC`,
      [classroomId]
    );
    res.json({ tasks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load tasks.' });
  }
}

async function getTaskSubmissions(req, res) {
  try {
    const { taskId } = req.params;
    const [taskRows] = await pool.query(
      `SELECT t.* FROM tasks t JOIN classrooms c ON c.id = t.classroom_id WHERE t.id = ? AND c.teacher_id = ?`,
      [taskId, req.user.id]
    );
    const task = taskRows[0];
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const [students] = await pool.query('SELECT id, name FROM students WHERE classroom_id = ? ORDER BY name', [task.classroom_id]);
    const [submissions] = await pool.query('SELECT * FROM submissions WHERE task_id = ?', [taskId]);

    const submissionByStudent = {};
    submissions.forEach((s) => (submissionByStudent[s.student_id] = s));

    const roster = students.map((s) => ({ student: s, submission: submissionByStudent[s.id] || null }));
    res.json({ task, roster });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load submissions.' });
  }
}

/** Lets a teacher re-run AI analysis on a submission (e.g. after a failure). */
async function reanalyzeSubmission(req, res) {
  try {
    const { submissionId } = req.params;
    const [rows] = await pool.query(
      `SELECT sub.*, t.title, t.description, t.max_score, t.classroom_id
       FROM submissions sub
       JOIN tasks t ON t.id = sub.task_id
       JOIN classrooms c ON c.id = t.classroom_id
       WHERE sub.id = ? AND c.teacher_id = ?`,
      [submissionId, req.user.id]
    );
    const sub = rows[0];
    if (!sub) return res.status(404).json({ message: 'Submission not found.' });

    await pool.query("UPDATE submissions SET status = 'analyzing' WHERE id = ?", [submissionId]);

    let result;
    if (sub.file_type === 'image') {
      const dataUrl = fileToBase64DataUrl(sub.file_path, 'image/jpeg');
      result = await analyzeImageSubmission({ title: sub.title, description: sub.description, maxScore: sub.max_score, base64DataUrl: dataUrl });
    } else {
      const text = sub.typed_text || sub.extracted_text || '';
      result = await analyzeTextSubmission({ title: sub.title, description: sub.description, maxScore: sub.max_score, studentText: text });
    }

    await pool.query(
      `UPDATE submissions SET status = 'analyzed', ai_score = ?, ai_summary = ?, ai_strengths = ?, ai_improvements = ?,
       extracted_text = COALESCE(?, extracted_text), analyzed_at = NOW() WHERE id = ?`,
      [result.score, result.summary, JSON.stringify(result.strengths), JSON.stringify(result.improvements), result.transcribedText || null, submissionId]
    );

    res.json({ message: 'Re-analysis complete.' });
  } catch (err) {
    console.error(err);
    await pool.query("UPDATE submissions SET status = 'failed' WHERE id = ?", [req.params.submissionId]).catch(() => {});
    res.status(500).json({ message: 'AI re-analysis failed. Please try again.' });
  }
}

/** Streams a colorful PDF report covering every student & task in a classroom. */
async function downloadClassroomReport(req, res) {
  try {
    const { classroomId } = req.params;
    const classroom = await ensureOwnsClassroom(classroomId, req.user.id);
    if (!classroom) return res.status(404).json({ message: 'Classroom not found.' });

    const [teacherRows] = await pool.query('SELECT name FROM teachers WHERE id = ?', [req.user.id]);
    const [tasks] = await pool.query('SELECT * FROM tasks WHERE classroom_id = ? ORDER BY task_date', [classroomId]);
    const [students] = await pool.query('SELECT * FROM students WHERE classroom_id = ? ORDER BY name', [classroomId]);
    const [submissions] = await pool.query(
      `SELECT sub.* FROM submissions sub JOIN tasks t ON t.id = sub.task_id WHERE t.classroom_id = ?`,
      [classroomId]
    );

    const studentRows = students.map((student) => {
      const subsForStudent = {};
      submissions
        .filter((s) => s.student_id === student.id)
        .forEach((s) => (subsForStudent[s.task_id] = s));
      return { student, submissions: subsForStudent };
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${classroom.name.replace(/\s+/g, '_')}_report.pdf"`);

    const doc = buildClassroomReport({ classroom, teacher: teacherRows[0], tasks, studentRows });
    doc.pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not generate report.' });
  }
}

module.exports = {
  getMyClassrooms,
  createTask,
  getClassroomTasks,
  getTaskSubmissions,
  reanalyzeSubmission,
  downloadClassroomReport,
};
