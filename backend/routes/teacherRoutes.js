const express = require('express');
const router = express.Router();
const { authenticate, authorizeRoles } = require('../middleware/auth');
const {
  getMyClassrooms,
  createTask,
  getClassroomTasks,
  getTaskSubmissions,
  reanalyzeSubmission,
  downloadClassroomReport,
} = require('../controllers/teacherController');

router.use(authenticate, authorizeRoles('teacher'));

router.get('/classrooms', getMyClassrooms);
router.get('/classrooms/:classroomId/tasks', getClassroomTasks);
router.post('/classrooms/:classroomId/tasks', createTask);
router.get('/classrooms/:classroomId/report', downloadClassroomReport);

router.get('/tasks/:taskId/submissions', getTaskSubmissions);

router.post('/submissions/:submissionId/reanalyze', reanalyzeSubmission);

module.exports = router;
