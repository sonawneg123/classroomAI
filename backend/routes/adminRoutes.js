const express = require('express');
const router = express.Router();
const { authenticate, authorizeRoles } = require('../middleware/auth');
const {
  createTeacher,
  listTeachers,
  createClassroom,
  listClassrooms,
  getStats,
  toggleTeacherActive,
} = require('../controllers/adminController');

router.use(authenticate, authorizeRoles('admin'));

router.get('/stats', getStats);

router.post('/teachers', createTeacher);
router.get('/teachers', listTeachers);
router.patch('/teachers/:id/toggle-active', toggleTeacherActive);

router.post('/classrooms', createClassroom);
router.get('/classrooms', listClassrooms);

module.exports = router;
