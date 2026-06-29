const fs = require('fs');
const { pool } = require('../config/db');
const { mimeToFileType } = require('../middleware/upload');
const { extractFromTxt, extractFromPdf, fileToBase64DataUrl } = require('../services/fileTextExtractor');
const { analyzeTextSubmission, analyzeImageSubmission } = require('../services/groqService');
const { buildStudentReport } = require('../services/pdfService');

async function getMyTasks(req, res) {
  try {
    const [tasks] = await pool.query(
      `SELECT t.*, sub.id AS submission_id, sub.status AS submission_status, sub.ai_score
       FROM tasks t
       LEFT JOIN submissions sub ON sub.task_id = t.id AND sub.student_id = ?
       WHERE t.classroom_id = ? AND t.is_active = 1
       ORDER BY t.task_date DESC, t.created_at DESC`,
      [req.user.id, req.user.classroomId]
    );
    res.json({ tasks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load tasks.' });
  }
}

/**
 * Runs Groq analysis for a freshly-created submission and writes the
 * result back to the DB. Wrapped separately so it can run without
 * blocking the HTTP response for long.
 */
async function runAnalysis(submissionId, task, { fileType, filePath, typedText }) {
  try {
    await pool.query("UPDATE submissions SET status = 'analyzing' WHERE id = ?", [submissionId]);

    let result;
    let extractedText = null;

    if (fileType === 'image') {
      const dataUrl = fileToBase64DataUrl(filePath, 'image/jpeg');
      result = await analyzeImageSubmission({
        title: task.title,
        description: task.description,
        maxScore: task.max_score,
        base64DataUrl: dataUrl,
      });
      extractedText = result.transcribedText;
    } else {
      let text = typedText;
      if (fileType === 'txt') text = await extractFromTxt(filePath);
      if (fileType === 'pdf') text = await extractFromPdf(filePath);

      if (!text || !text.trim()) {
        throw new Error('Could not read any text from the submission.');
      }
      extractedText = text;
      result = await analyzeTextSubmission({
        title: task.title,
        description: task.description,
        maxScore: task.max_score,
        studentText: text,
      });
    }

    await pool.query(
      `UPDATE submissions SET status = 'analyzed', ai_score = ?, ai_summary = ?, ai_strengths = ?, ai_improvements = ?,
       extracted_text = ?, analyzed_at = NOW() WHERE id = ?`,
      [result.score, result.summary, JSON.stringify(result.strengths), JSON.stringify(result.improvements), extractedText, submissionId]
    );
  } catch (err) {
    console.error('AI analysis failed for submission', submissionId, err.message);
    await pool.query("UPDATE submissions SET status = 'failed' WHERE id = ?", [submissionId]);
  }
}

async function submitTask(req, res) {
  try {
    const { taskId } = req.params;
    const { typedText } = req.body;
    const file = req.file;

    const [taskRows] = await pool.query('SELECT * FROM tasks WHERE id = ? AND classroom_id = ?', [taskId, req.user.classroomId]);
    const task = taskRows[0];
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    if (!file && !typedText) {
      return res.status(400).json({ message: 'Please upload a file or type your answer.' });
    }

    const [existing] = await pool.query('SELECT id, file_path FROM submissions WHERE task_id = ? AND student_id = ?', [taskId, req.user.id]);

    let fileType = 'text';
    let filePath = null;
    let originalFilename = null;

    if (file) {
      fileType = mimeToFileType(file.mimetype);
      filePath = file.path;
      originalFilename = file.originalname;
    }

    let submissionId;
    if (existing.length) {
      submissionId = existing[0].id;
      // Clean up the previously uploaded file, if any, on resubmission
      if (existing[0].file_path && fs.existsSync(existing[0].file_path)) {
        fs.unlink(existing[0].file_path, () => {});
      }
      await pool.query(
        `UPDATE submissions SET file_path = ?, original_filename = ?, file_type = ?, typed_text = ?,
         status = 'submitted', ai_score = NULL, ai_summary = NULL, ai_strengths = NULL, ai_improvements = NULL,
         extracted_text = NULL, submitted_at = NOW(), analyzed_at = NULL
         WHERE id = ?`,
        [filePath, originalFilename, fileType, typedText || null, submissionId]
      );
    } else {
      const [result] = await pool.query(
        `INSERT INTO submissions (task_id, student_id, file_path, original_filename, file_type, typed_text)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [taskId, req.user.id, filePath, originalFilename, fileType, typedText || null]
      );
      submissionId = result.insertId;
    }

    res.status(201).json({ message: 'Submission received! AI is reviewing it now.', submissionId });

    // Fire-and-forget so the student isn't stuck waiting on the AI call.
    runAnalysis(submissionId, task, { fileType, filePath, typedText });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not submit your work. Please try again.' });
  }
}

async function getMySubmissions(req, res) {
  try {
    const [submissions] = await pool.query(
      `SELECT sub.*, t.title AS task_title, t.max_score
       FROM submissions sub JOIN tasks t ON t.id = sub.task_id
       WHERE sub.student_id = ? ORDER BY sub.submitted_at DESC`,
      [req.user.id]
    );
    res.json({ submissions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not load your submissions.' });
  }
}

async function downloadMyReport(req, res) {
  try {
    const [studentRows] = await pool.query('SELECT * FROM students WHERE id = ?', [req.user.id]);
    const student = studentRows[0];
    const [classroomRows] = await pool.query('SELECT * FROM classrooms WHERE id = ?', [req.user.classroomId]);
    const classroom = classroomRows[0];

    const [tasks] = await pool.query('SELECT * FROM tasks WHERE classroom_id = ? ORDER BY task_date', [req.user.classroomId]);
    const [submissions] = await pool.query('SELECT * FROM submissions WHERE student_id = ?', [req.user.id]);
    const submissionByTask = {};
    submissions.forEach((s) => (submissionByTask[s.task_id] = s));

    const rows = tasks.map((task) => ({ task, submission: submissionByTask[task.id] || null }));

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${student.name.replace(/\s+/g, '_')}_progress_report.pdf"`);

    const doc = buildStudentReport({ student, classroom, rows });
    doc.pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Could not generate your report.' });
  }
}

module.exports = { getMyTasks, submitTask, getMySubmissions, downloadMyReport };
