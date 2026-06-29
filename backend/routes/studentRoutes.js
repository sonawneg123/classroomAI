const express = require('express');
const router = express.Router();
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { getMyTasks, submitTask, getMySubmissions, downloadMyReport } = require('../controllers/studentController');

router.use(authenticate, authorizeRoles('student'));

router.get('/tasks', getMyTasks);
router.post('/tasks/:taskId/submit', upload.single('file'), submitTask);
router.get('/submissions', getMySubmissions);
router.get('/report', downloadMyReport);

module.exports = router;
