const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Enable foreign keys and WAL mode for reliability & performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS offices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      campus TEXT NOT NULL,
      email TEXT NOT NULL,
      head_name TEXT NOT NULL,
      location TEXT NOT NULL,
      operating_hours TEXT NOT NULL,
      sla_days INTEGER DEFAULT 3,
      is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      office_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      is_confidential INTEGER DEFAULT 0,
      FOREIGN KEY (office_id) REFERENCES offices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id TEXT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'staff', 'office_head', 'admin')),
      office_id INTEGER,
      campus TEXT,
      college TEXT,
      program TEXT,
      year_level TEXT,
      phone TEXT,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (office_id) REFERENCES offices(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_number TEXT UNIQUE NOT NULL,
      tracking_pin TEXT NOT NULL,
      student_id INTEGER,
      student_id_number TEXT,
      student_name TEXT NOT NULL,
      student_email TEXT NOT NULL,
      student_campus TEXT NOT NULL,
      student_program TEXT,
      office_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Routine', 'Urgent', 'Critical')),
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      is_confidential INTEGER DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Pending Student Action', 'Resolved', 'Closed', 'Reopened')),
      assigned_to INTEGER,
      resolution_summary TEXT,
      resolution_date DATETIME,
      sla_due_date DATETIME,
      is_archived INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (office_id) REFERENCES offices(id) ON DELETE RESTRICT,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
      FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ticket_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      file_type TEXT,
      uploaded_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      user_id INTEGER,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      message TEXT NOT NULL,
      is_internal INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ticket_timeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER UNIQUE NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      timeliness_rating INTEGER CHECK(timeliness_rating BETWEEN 1 AND 5),
      staff_helpfulness_rating INTEGER CHECK(staff_helpfulness_rating BETWEEN 1 AND 5),
      resolution_clarity_rating INTEGER CHECK(resolution_clarity_rating BETWEEN 1 AND 5),
      comments TEXT,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      office_id INTEGER,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      category TEXT NOT NULL,
      FOREIGN KEY (office_id) REFERENCES offices(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      ip_address TEXT DEFAULT '127.0.0.1',
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seedData() {
  const officeCount = db.prepare('SELECT COUNT(*) as count FROM offices').get().count;
  if (officeCount > 0) return; // already seeded

  console.log('Seeding initial data for CHMSU Student Relationship Management System...');

  // 1. Insert Offices
  const insertOffice = db.prepare(`
    INSERT INTO offices (code, name, campus, email, head_name, location, operating_hours, sla_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const officesData = [
    ['REG', 'Office of the University Registrar', 'Talisay (Main)', 'registrar@chmsu.edu.ph', 'Prof. Maria Elena Santos', 'Administration Bldg, 1st Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 3],
    ['OSAS', 'Office of Student Affairs and Services', 'Talisay (Main)', 'osas@chmsu.edu.ph', 'Dean Alex Ramos', 'Student Activity Center, 2nd Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 2],
    ['GUIDANCE', 'Guidance & Counseling Center', 'Talisay (Main)', 'guidance@chmsu.edu.ph', 'Dr. Carmela Fernandez, RGC', 'Student Wellness Bldg, Room 204', 'Mon - Fri, 8:00 AM - 5:00 PM', 1],
    ['MIS', 'Management Information System / IT Services', 'Talisay (Main)', 'mis@chmsu.edu.ph', 'Engr. John Paul Silva', 'IT Complex, 2nd Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 2],
    ['CASHIER', 'Cashier & Accounting Services', 'Talisay (Main)', 'accounting@chmsu.edu.ph', 'Ms. Teresa Villarosa, CPA', 'Finance Hall, Window 1-4', 'Mon - Fri, 8:30 AM - 4:00 PM', 2],
    ['CLINIC', 'University Health Services (Clinic)', 'Talisay (Main)', 'clinic@chmsu.edu.ph', 'Dr. Roberto Villanueva, MD', 'University Infirmary Ground Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 1],
    ['LIBRARY', 'University Library Services', 'Talisay (Main)', 'library@chmsu.edu.ph', 'Ms. Lilia Bautista, RL', 'Knowledge Center & Library', 'Mon - Sat, 8:00 AM - 6:00 PM', 2],
    ['DEAN_CICS', 'College of Information & Communications Technology', 'Talisay (Main)', 'cics.dean@chmsu.edu.ph', 'Dr. Allan Soriano', 'ICT Building, Dean Suite 301', 'Mon - Fri, 8:00 AM - 5:00 PM', 3]
  ];

  for (const o of officesData) {
    insertOffice.run(...o);
  }

  // 2. Insert Categories
  const insertCategory = db.prepare(`
    INSERT INTO categories (office_id, name, description, is_confidential)
    VALUES (?, ?, ?, ?)
  `);

  const categoriesData = [
    // Registrar (office 1)
    [1, 'Official Transcript of Records (TOR)', 'Requests, tracking, and certification of academic transcripts', 0],
    [1, 'Certificate of Grades (COG)', 'Semester evaluation and certified grade slips', 0],
    [1, 'Honorable Dismissal / Transfer Credential', 'Clearance and transfer credential release', 0],
    [1, 'Correction of Student Record', 'Correction of legal name, birthdate, or subject enrollment errors', 0],
    [1, 'Graduation Evaluation & Clearance', 'Degree evaluation and commencement certification', 0],

    // OSAS (office 2)
    [2, 'Student ID Validation & Replacement', 'Lost ID cards, digital validation, and RFID replacements', 0],
    [2, 'Student Organization Activity Permit', 'Event approvals, facility requests, and recognized club activities', 0],
    [2, 'Scholarship & Financial Assistance Assistance', 'CHED TES, TDP, LGU scholarships, and stipend verification', 0],
    [2, 'Student Grievance / Non-Academic Concern', 'Formal student complaints, peer disputes, or campus service concerns', 0],

    // Guidance (office 3)
    [3, 'Mental Health Support & Counseling Session', 'Confidential psychological consultation and guidance booking', 1],
    [3, 'Exit Interview Clearance', 'Graduating or transferring student exit assessment', 1],
    [3, 'Academic Distress & Personal Adjustment', 'Coping with course stress, family matters, or career counseling', 1],

    // MIS / IT (office 4)
    [4, 'CHMSU Portal Login & Account Recovery', 'Student portal credential reset and access restoration', 0],
    [4, 'Google Workspace / University Email Support', 'Institutional email provisioning, 2FA, and password reset', 0],
    [4, 'Campus Wi-Fi & LMS Access Issue', 'Problems connecting to eduroam/campus Wi-Fi or Moodle/LMS', 0],

    // Cashier / Accounting (office 5)
    [5, 'Tuition Assessment & Payment Verification', 'Payment receipt validation, promissory notes, and ledger audit', 0],
    [5, 'Refund & Scholarship Crediting', 'Refund of overpayment and scholarship disbursement status', 0],

    // Clinic (office 6)
    [6, 'Medical / Dental Clearance', 'Annual medical exam, sports clearance, and OJT health certificates', 0],
    [6, 'Health Incident & Clinic Consultation', 'Campus health checkup or emergency consultation record', 1],

    // Library (office 7)
    [7, 'Book Loan & Clearance Inquiries', 'Borrowing limits, lost book resolution, and semestral library signing', 0],
    [7, 'Online Journal & Database Access (EBSCO/IEEE)', 'Off-campus library database credentials', 0],

    // Dean CICS (office 8)
    [8, 'Curriculum Advising & Overload Request', 'Academic overload, prerequisite waivers, and graduation deficiency', 0],
    [8, 'Capstone / Thesis Committee Concern', 'Proposal defense scheduling, mentor consultation, and panel compliance', 0]
  ];

  for (const c of categoriesData) {
    insertCategory.run(...c);
  }

  // 3. Insert Users
  const insertUser = db.prepare(`
    INSERT INTO users (student_id, name, email, password, role, office_id, campus, college, program, year_level, phone)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const usersData = [
    // Superadmin
    [null, 'Dr. Roberto Gomez', 'admin@chmsu.edu.ph', 'admin123', 'admin', null, 'Talisay (Main)', 'Administration', 'Office of the University President / VP', null, '+63 917 111 2222'],
    
    // Office Heads & Staff
    [null, 'Prof. Maria Elena Santos', 'registrar@chmsu.edu.ph', 'staff123', 'office_head', 1, 'Talisay (Main)', 'Registrar', 'Registrar Records', null, '+63 918 222 3333'],
    [null, 'Mr. Kevin Alcantara', 'registrar.staff@chmsu.edu.ph', 'staff123', 'staff', 1, 'Talisay (Main)', 'Registrar', 'Evaluation Staff', null, '+63 918 222 3334'],
    
    [null, 'Dean Alex Ramos', 'osas@chmsu.edu.ph', 'staff123', 'office_head', 2, 'Talisay (Main)', 'OSAS', 'Student Welfare', null, '+63 919 333 4444'],
    [null, 'Dr. Carmela Fernandez, RGC', 'guidance@chmsu.edu.ph', 'staff123', 'office_head', 3, 'Talisay (Main)', 'Guidance Center', 'Psychological Services', null, '+63 920 444 5555'],
    [null, 'Engr. John Paul Silva', 'mis@chmsu.edu.ph', 'staff123', 'office_head', 4, 'Talisay (Main)', 'MIS', 'IT Infrastructure', null, '+63 921 555 6666'],
    [null, 'Ms. Teresa Villarosa, CPA', 'cashier@chmsu.edu.ph', 'staff123', 'office_head', 5, 'Talisay (Main)', 'Finance', 'Accounting Division', null, '+63 922 666 7777'],
    [null, 'Dr. Allan Soriano', 'cics.dean@chmsu.edu.ph', 'staff123', 'office_head', 8, 'Talisay (Main)', 'College of Information and Communications Technology', 'CICS Dean', null, '+63 923 777 8888'],

    // Students
    ['2022-01429-T', 'Ron Gabriel H. Baylon', 'student@chmsu.edu.ph', 'student123', 'student', null, 'Talisay (Main)', 'CICS', 'BS Information Systems', '4th Year', '+63 995 842 1092'],
    ['2023-00812-F', 'Angela M. Oñate', 'angela.onate@chmsu.edu.ph', 'student123', 'student', null, 'Fortune Towne', 'CBA', 'BS Hospitality Management', '3rd Year', '+63 998 712 3456'],
    ['2022-02115-A', 'Kheishia Faith G. Mationg', 'kheishia.mationg@chmsu.edu.ph', 'student123', 'student', null, 'Alijis', 'CIT', 'BS Industrial Technology', '4th Year', '+63 917 890 1234'],
    ['2024-00450-B', 'Mark Jayson Dela Cruz', 'mark.delacruz@chmsu.edu.ph', 'student123', 'student', null, 'Binalbagan', 'COED', 'Bachelor of Secondary Education', '2nd Year', '+63 926 555 4321']
  ];

  for (const u of usersData) {
    insertUser.run(...u);
  }

  // 4. Insert Initial FAQs
  const insertFaq = db.prepare(`
    INSERT INTO faqs (office_id, question, answer, category)
    VALUES (?, ?, ?, ?)
  `);

  const faqsData = [
    [1, 'How many working days does it take to process an Official Transcript of Records (TOR)?', 'Standard processing for a regular TOR request is three (3) to five (5) working days upon presentation of signed university clearance and official payment slip.', 'Registrar Records'],
    [1, 'Can I authorize a relative to claim my scholastic records on my behalf?', 'Yes. The authorized representative must bring: (1) A signed authorization letter from the student, (2) Valid ID of the student (photocopy with 3 specimen signatures), and (3) Original valid government ID of the representative.', 'Registrar Policy'],
    [2, 'How do I replace a damaged or lost CHMSU Student RFID ID card?', 'First, secure an Affidavit of Loss (if lost) and pay the replacement fee of ₱150 at the Cashier. Then submit your concern ticket here under OSAS with the receipt attachment to schedule ID printing.', 'Student Welfare'],
    [3, 'Are guidance counseling sessions confidential?', 'Yes. All consultations and counseling records are strictly confidential under Republic Act No. 9258 (Guidance and Counseling Act) and RA 10173 (Data Privacy Act of 2012). No unauthorized personnel can view your session details.', 'Mental Health & Privacy'],
    [4, 'I cannot log in to my CHMSU Student Portal or forgot my password. What should I do?', 'Submit an IT Support ticket here with your Student ID Number, registered personal email, and a photo of your Student ID card. Our MIS technicians typically reset portal access within 2 to 4 office hours.', 'Account Recovery'],
    [5, 'How do I verify if my CHED Tertiary Education Subsidy (TES) is credited?', 'Log into this portal and file a Cashier/Accounting ticket under "Refund & Scholarship Crediting" stating your Student ID, Semester, and Awardee Batch number.', 'Finance & Grants']
  ];

  for (const f of faqsData) {
    insertFaq.run(...f);
  }

  console.log('Core reference seeding completed (tickets and transactional logs left empty).');
}

initSchema();
seedData();

module.exports = db;
