-- ============================================================================
--  ClassTrack AI — Database Schema
--  MySQL 8.0+
--
--  Run:  mysql -u root -p < test.sql
-- ============================================================================

DROP DATABASE IF EXISTS classtrack_ai;
CREATE DATABASE classtrack_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE classtrack_ai;

-- ----------------------------------------------------------------------------
-- ADMINS
-- The platform owner(s). Seeded with one default admin (see bottom of file).
-- ----------------------------------------------------------------------------
CREATE TABLE admins (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100)        NOT NULL,
    email           VARCHAR(150)        NOT NULL UNIQUE,
    password_hash   VARCHAR(255)        NOT NULL,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- TEACHERS
-- Created by an admin. Teachers own one or more classrooms.
-- ----------------------------------------------------------------------------
CREATE TABLE teachers (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100)        NOT NULL,
    email           VARCHAR(150)        NOT NULL UNIQUE,
    password_hash   VARCHAR(255)        NOT NULL,
    created_by      INT                 NULL,
    is_active       TINYINT(1)          NOT NULL DEFAULT 1,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_teacher_admin FOREIGN KEY (created_by) REFERENCES admins(id)
        ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- CLASSROOMS
-- Created by an admin and assigned to a teacher. class_code is the
-- unique code students use to register.
-- ----------------------------------------------------------------------------
CREATE TABLE classrooms (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(150)        NOT NULL,
    subject         VARCHAR(100)        NULL,
    section         VARCHAR(50)         NULL,
    class_code      VARCHAR(12)         NOT NULL UNIQUE,
    teacher_id      INT                 NOT NULL,
    created_by      INT                 NULL,
    is_active       TINYINT(1)          NOT NULL DEFAULT 1,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_classroom_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_classroom_admin FOREIGN KEY (created_by) REFERENCES admins(id)
        ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- STUDENTS
-- Self-register using their name + a classroom's class_code + a new
-- password. (name, classroom_id) is unique so two classmates can't
-- collide, while the same person can join multiple classrooms.
-- ----------------------------------------------------------------------------
CREATE TABLE students (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(100)        NOT NULL,
    password_hash   VARCHAR(255)        NOT NULL,
    classroom_id    INT                 NOT NULL,
    roll_number     VARCHAR(20)         NULL,
    is_active       TINYINT(1)          NOT NULL DEFAULT 1,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms(id)
        ON DELETE CASCADE,
    UNIQUE KEY uq_student_name_classroom (name, classroom_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- TASKS
-- Daily tasks/assignments a teacher posts to a classroom.
-- ----------------------------------------------------------------------------
CREATE TABLE tasks (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    classroom_id    INT                 NOT NULL,
    teacher_id      INT                 NOT NULL,
    title           VARCHAR(200)        NOT NULL,
    description     TEXT                NULL,
    instructions    TEXT                NULL,
    max_score       INT                 NOT NULL DEFAULT 100,
    due_date        DATE                NULL,
    task_date       DATE                NOT NULL DEFAULT (CURRENT_DATE),
    is_active       TINYINT(1)          NOT NULL DEFAULT 1,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_task_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_task_teacher FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- SUBMISSIONS
-- A student's response to a task: an uploaded handwritten photo, PDF,
-- .txt file, or typed text. AI analysis fields are filled in async
-- after the Groq API call completes.
-- ----------------------------------------------------------------------------
CREATE TABLE submissions (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    task_id             INT                 NOT NULL,
    student_id          INT                 NOT NULL,
    file_path           VARCHAR(500)        NULL,
    original_filename   VARCHAR(255)        NULL,
    file_type           ENUM('image','pdf','txt','text') NOT NULL,
    typed_text          TEXT                NULL,
    extracted_text      MEDIUMTEXT          NULL,
    ai_score            DECIMAL(5,2)        NULL,
    ai_summary          TEXT                NULL,
    ai_strengths        TEXT                NULL,
    ai_improvements     TEXT                NULL,
    status              ENUM('submitted','analyzing','analyzed','failed') NOT NULL DEFAULT 'submitted',
    submitted_at        TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    analyzed_at         TIMESTAMP           NULL,
    CONSTRAINT fk_submission_task FOREIGN KEY (task_id) REFERENCES tasks(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_submission_student FOREIGN KEY (student_id) REFERENCES students(id)
        ON DELETE CASCADE,
    UNIQUE KEY uq_submission_task_student (task_id, student_id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- REPORTS (optional history log of generated PDF reports)
-- ----------------------------------------------------------------------------
CREATE TABLE reports (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    report_type     ENUM('classroom','task','student') NOT NULL,
    reference_id    INT                 NOT NULL,
    file_path       VARCHAR(500)        NOT NULL,
    generated_by    VARCHAR(100)        NULL,
    created_at      TIMESTAMP           DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Helpful indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_tasks_classroom        ON tasks(classroom_id);
CREATE INDEX idx_submissions_task       ON submissions(task_id);
CREATE INDEX idx_submissions_student    ON submissions(student_id);
CREATE INDEX idx_students_classroom     ON students(classroom_id);
CREATE INDEX idx_classrooms_teacher     ON classrooms(teacher_id);

-- ----------------------------------------------------------------------------
-- SEED DATA
-- Passwords must be bcrypt-hashed, so seeding is done from Node (not SQL)
-- where the bcryptjs library is available. After running this schema,
-- from the backend/ folder run:
--
--      npm run seed
--
-- This creates:
--   Admin   -> admin@classtrack.ai   / Admin@123
--   Teacher -> teacher@classtrack.ai / Teacher@123
--   Classroom "Grade 8 - Mathematics" with class code DEMO1234
--
-- See backend/seed.js for details. Change these passwords after first login.
-- ----------------------------------------------------------------------------
