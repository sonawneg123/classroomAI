const express = require('express');
const router = express.Router();
const { adminLogin, teacherLogin, studentRegister, studentLogin } = require('../controllers/authController');

router.post('/admin/login', adminLogin);
router.post('/teacher/login', teacherLogin);
router.post('/student/register', studentRegister);
router.post('/student/login', studentLogin);

module.exports = router;
