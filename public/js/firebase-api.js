/**
 * CHMSU-SRMS Firebase Firestore Backend Adapter (Spark Free Tier)
 * Replaces Express + SQLite calls when window.FIREBASE_CONFIG.apiKey is set.
 */
(function () {
  const MAX_SPARK_DOC_BYTES = 750000; // Safe headroom under Firestore's 1 MiB doc limit

  const FirebaseAPI = {
    _db: null,
    _seedPromise: null,

    isEnabled() {
      return Boolean(
        window.FIREBASE_CONFIG &&
        window.FIREBASE_CONFIG.apiKey &&
        window.FIREBASE_CONFIG.projectId &&
        typeof window.firebase !== 'undefined'
      );
    },

    getDb() {
      if (!this._db) {
        if (!firebase.apps.length) {
          firebase.initializeApp(window.FIREBASE_CONFIG);
        }
        this._db = firebase.firestore();
      }
      return this._db;
    },

    async nextSeq(counterName, fallbackStart = 0) {
      const db = this.getDb();
      const ref = db.collection('counters').doc(counterName);
      return db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists ? Number(snap.data().seq || 0) : fallbackStart;
        const next = current + 1;
        tx.set(ref, { seq: next }, { merge: true });
        return next;
      });
    },

    async logAudit(userId, userName, userRole, action, targetType, targetId, details) {
      try {
        const db = this.getDb();
        const id = await this.nextSeq('audit_logs', 4);
        await db.collection('audit_logs').doc(String(id)).set({
          id,
          user_id: userId || null,
          user_name: userName || 'Anonymous / Guest',
          user_role: userRole || 'guest',
          action,
          target_type: targetType,
          target_id: targetId ? String(targetId) : null,
          ip_address: 'Firebase-Client',
          details: details || '',
          created_at: new Date().toISOString()
        });
      } catch (err) {
        console.error('Firestore audit log failed:', err.message);
      }
    },

    async ensureSeeded() {
      if (this._seedPromise) return this._seedPromise;

      this._seedPromise = (async () => {
        const db = this.getDb();
        const existing = await db.collection('offices').limit(1).get();
        if (!existing.empty) return;

        console.log('Seeding CHMSU-SRMS initial data into Cloud Firestore...');
        const batch = db.batch();
        const now = Date.now();
        const isoOffset = (msOffset) => new Date(now + msOffset).toISOString();
        const DAY = 24 * 3600 * 1000;
        const HOUR = 3600 * 1000;

        const offices = [
          [1, 'REG', 'Office of the University Registrar', 'Talisay (Main)', 'registrar@chmsu.edu.ph', 'Prof. Maria Elena Santos', 'Administration Bldg, 1st Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 3],
          [2, 'OSAS', 'Office of Student Affairs and Services', 'Talisay (Main)', 'osas@chmsu.edu.ph', 'Dean Alex Ramos', 'Student Activity Center, 2nd Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 2],
          [3, 'GUIDANCE', 'Guidance & Counseling Center', 'Talisay (Main)', 'guidance@chmsu.edu.ph', 'Dr. Carmela Fernandez, RGC', 'Student Wellness Bldg, Room 204', 'Mon - Fri, 8:00 AM - 5:00 PM', 1],
          [4, 'MIS', 'Management Information System / IT Services', 'Talisay (Main)', 'mis@chmsu.edu.ph', 'Engr. John Paul Silva', 'IT Complex, 2nd Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 2],
          [5, 'CASHIER', 'Cashier & Accounting Services', 'Talisay (Main)', 'accounting@chmsu.edu.ph', 'Ms. Teresa Villarosa, CPA', 'Finance Hall, Window 1-4', 'Mon - Fri, 8:30 AM - 4:00 PM', 2],
          [6, 'CLINIC', 'University Health Services (Clinic)', 'Talisay (Main)', 'clinic@chmsu.edu.ph', 'Dr. Roberto Villanueva, MD', 'University Infirmary Ground Floor', 'Mon - Fri, 8:00 AM - 5:00 PM', 1],
          [7, 'LIBRARY', 'University Library Services', 'Talisay (Main)', 'library@chmsu.edu.ph', 'Ms. Lilia Bautista, RL', 'Knowledge Center & Library', 'Mon - Sat, 8:00 AM - 6:00 PM', 2],
          [8, 'DEAN_CICS', 'College of Information & Communications Technology', 'Talisay (Main)', 'cics.dean@chmsu.edu.ph', 'Dr. Allan Soriano', 'ICT Building, Dean Suite 301', 'Mon - Fri, 8:00 AM - 5:00 PM', 3]
        ];
        offices.forEach(([id, code, name, campus, email, head_name, location, operating_hours, sla_days]) => {
          batch.set(db.collection('offices').doc(String(id)), {
            id, code, name, campus, email, head_name, location, operating_hours, sla_days, is_active: 1
          });
        });

        const categories = [
          [1, 1, 'Official Transcript of Records (TOR)', 'Requests, tracking, and certification of academic transcripts', 0],
          [2, 1, 'Certificate of Grades (COG)', 'Semester evaluation and certified grade slips', 0],
          [3, 1, 'Honorable Dismissal / Transfer Credential', 'Clearance and transfer credential release', 0],
          [4, 1, 'Correction of Student Record', 'Correction of legal name, birthdate, or subject enrollment errors', 0],
          [5, 1, 'Graduation Evaluation & Clearance', 'Degree evaluation and commencement certification', 0],
          [6, 2, 'Student ID Validation & Replacement', 'Lost ID cards, digital validation, and RFID replacements', 0],
          [7, 2, 'Student Organization Activity Permit', 'Event approvals, facility requests, and recognized club activities', 0],
          [8, 2, 'Scholarship & Financial Assistance Assistance', 'CHED TES, TDP, LGU scholarships, and stipend verification', 0],
          [9, 2, 'Student Grievance / Non-Academic Concern', 'Formal student complaints, peer disputes, or campus service concerns', 0],
          [10, 3, 'Mental Health Support & Counseling Session', 'Confidential psychological consultation and guidance booking', 1],
          [11, 3, 'Exit Interview Clearance', 'Graduating or transferring student exit assessment', 1],
          [12, 3, 'Academic Distress & Personal Adjustment', 'Coping with course stress, family matters, or career counseling', 1],
          [13, 4, 'CHMSU Portal Login & Account Recovery', 'Student portal credential reset and access restoration', 0],
          [14, 4, 'Google Workspace / University Email Support', 'Institutional email provisioning, 2FA, and password reset', 0],
          [15, 4, 'Campus Wi-Fi & LMS Access Issue', 'Problems connecting to eduroam/campus Wi-Fi or Moodle/LMS', 0],
          [16, 5, 'Tuition Assessment & Payment Verification', 'Payment receipt validation, promissory notes, and ledger audit', 0],
          [17, 5, 'Refund & Scholarship Crediting', 'Refund of overpayment and scholarship disbursement status', 0],
          [18, 6, 'Medical / Dental Clearance', 'Annual medical exam, sports clearance, and OJT health certificates', 0],
          [19, 6, 'Health Incident & Clinic Consultation', 'Campus health checkup or emergency consultation record', 1],
          [20, 7, 'Book Loan & Clearance Inquiries', 'Borrowing limits, lost book resolution, and semestral library signing', 0],
          [21, 7, 'Online Journal & Database Access (EBSCO/IEEE)', 'Off-campus library database credentials', 0],
          [22, 8, 'Curriculum Advising & Overload Request', 'Academic overload, prerequisite waivers, and graduation deficiency', 0],
          [23, 8, 'Capstone / Thesis Committee Concern', 'Proposal defense scheduling, mentor consultation, and panel compliance', 0]
        ];
        categories.forEach(([id, office_id, name, description, is_confidential]) => {
          batch.set(db.collection('categories').doc(String(id)), {
            id, office_id, name, description, is_confidential
          });
        });

        const users = [
          [1, null, 'Dr. Roberto Gomez', 'admin@chmsu.edu.ph', 'admin123', 'admin', null, 'Talisay (Main)', 'Administration', 'Office of the University President / VP', null, '+63 917 111 2222'],
          [2, null, 'Prof. Maria Elena Santos', 'registrar@chmsu.edu.ph', 'staff123', 'office_head', 1, 'Talisay (Main)', 'Registrar', 'Registrar Records', null, '+63 918 222 3333'],
          [3, null, 'Mr. Kevin Alcantara', 'registrar.staff@chmsu.edu.ph', 'staff123', 'staff', 1, 'Talisay (Main)', 'Registrar', 'Evaluation Staff', null, '+63 918 222 3334'],
          [4, null, 'Dean Alex Ramos', 'osas@chmsu.edu.ph', 'staff123', 'office_head', 2, 'Talisay (Main)', 'OSAS', 'Student Welfare', null, '+63 919 333 4444'],
          [5, null, 'Dr. Carmela Fernandez, RGC', 'guidance@chmsu.edu.ph', 'staff123', 'office_head', 3, 'Talisay (Main)', 'Guidance Center', 'Psychological Services', null, '+63 920 444 5555'],
          [6, null, 'Engr. John Paul Silva', 'mis@chmsu.edu.ph', 'staff123', 'office_head', 4, 'Talisay (Main)', 'MIS', 'IT Infrastructure', null, '+63 921 555 6666'],
          [7, null, 'Ms. Teresa Villarosa, CPA', 'cashier@chmsu.edu.ph', 'staff123', 'office_head', 5, 'Talisay (Main)', 'Finance', 'Accounting Division', null, '+63 922 666 7777'],
          [8, null, 'Dr. Allan Soriano', 'cics.dean@chmsu.edu.ph', 'staff123', 'office_head', 8, 'Talisay (Main)', 'College of Information and Communications Technology', 'CICS Dean', null, '+63 923 777 8888'],
          [9, '2022-01429-T', 'Ron Gabriel H. Baylon', 'student@chmsu.edu.ph', 'student123', 'student', null, 'Talisay (Main)', 'CICS', 'BS Information Systems', '4th Year', '+63 995 842 1092'],
          [10, '2023-00812-F', 'Angela M. Oñate', 'angela.onate@chmsu.edu.ph', 'student123', 'student', null, 'Fortune Towne', 'CBA', 'BS Hospitality Management', '3rd Year', '+63 998 712 3456'],
          [11, '2022-02115-A', 'Kheishia Faith G. Mationg', 'kheishia.mationg@chmsu.edu.ph', 'student123', 'student', null, 'Alijis', 'CIT', 'BS Industrial Technology', '4th Year', '+63 917 890 1234'],
          [12, '2024-00450-B', 'Mark Jayson Dela Cruz', 'mark.delacruz@chmsu.edu.ph', 'student123', 'student', null, 'Binalbagan', 'COED', 'Bachelor of Secondary Education', '2nd Year', '+63 926 555 4321']
        ];
        users.forEach(([id, student_id, name, email, password, role, office_id, campus, college, program, year_level, phone]) => {
          batch.set(db.collection('users').doc(String(id)), {
            id, student_id, name, email, password, role, office_id, campus, college, program, year_level, phone, is_active: 1, created_at: isoOffset(-5 * DAY)
          });
        });

        const faqs = [
          [1, 1, 'How many working days does it take to process an Official Transcript of Records (TOR)?', 'Standard processing for a regular TOR request is three (3) to five (5) working days upon presentation of signed university clearance and official payment slip.', 'Registrar Records'],
          [2, 1, 'Can I authorize a relative to claim my scholastic records on my behalf?', 'Yes. The authorized representative must bring: (1) A signed authorization letter from the student, (2) Valid ID of the student (photocopy with 3 specimen signatures), and (3) Original valid government ID of the representative.', 'Registrar Policy'],
          [3, 2, 'How do I replace a damaged or lost CHMSU Student RFID ID card?', 'First, secure an Affidavit of Loss (if lost) and pay the replacement fee of ₱150 at the Cashier. Then submit your concern ticket here under OSAS with the receipt attachment to schedule ID printing.', 'Student Welfare'],
          [4, 3, 'Are guidance counseling sessions confidential?', 'Yes. All consultations and counseling records are strictly confidential under Republic Act No. 9258 (Guidance and Counseling Act) and RA 10173 (Data Privacy Act of 2012). No unauthorized personnel can view your session details.', 'Mental Health & Privacy'],
          [5, 4, 'I cannot log in to my CHMSU Student Portal or forgot my password. What should I do?', 'Submit an IT Support ticket here with your Student ID Number, registered personal email, and a photo of your Student ID card. Our MIS technicians typically reset portal access within 2 to 4 office hours.', 'Account Recovery'],
          [6, 5, 'How do I verify if my CHED Tertiary Education Subsidy (TES) is credited?', 'Log into this portal and file a Cashier/Accounting ticket under "Refund & Scholarship Crediting" stating your Student ID, Semester, and Awardee Batch number.', 'Finance & Grants']
        ];
        faqs.forEach(([id, office_id, question, answer, category]) => {
          batch.set(db.collection('faqs').doc(String(id)), { id, office_id, question, answer, category });
        });

        const tickets = [
          {
            id: 1, ticket_number: 'CHMSU-2026-0101', tracking_pin: '4912', student_id: 9, student_id_number: '2022-01429-T',
            student_name: 'Ron Gabriel H. Baylon', student_email: 'student@chmsu.edu.ph', student_campus: 'Talisay (Main)',
            student_program: 'BS Information Systems', office_id: 1, category_id: 1, priority: 'Routine',
            subject: 'Urgent Request for Official Transcript of Records (TOR) for Employment Onboarding',
            description: 'Good day, Office of the Registrar. I have a job offer from an IT consulting firm in Bacolod City requiring my certified TOR with dry seal by next week. I have completed all clearance requirements and attached my payment receipt.',
            is_confidential: 0, status: 'Resolved', assigned_to: 3,
            resolution_summary: 'Your Official Transcript of Records (2 copies with dry seal and university serial number) has been prepared and released to the Registrar Release Window 2. You may claim it anytime between 8 AM to 4 PM.',
            resolution_date: isoOffset(-DAY), sla_due_date: isoOffset(2 * DAY), is_archived: 0,
            created_at: isoOffset(-4 * DAY), updated_at: isoOffset(-DAY)
          },
          {
            id: 2, ticket_number: 'CHMSU-2026-0102', tracking_pin: '7731', student_id: 9, student_id_number: '2022-01429-T',
            student_name: 'Ron Gabriel H. Baylon', student_email: 'student@chmsu.edu.ph', student_campus: 'Talisay (Main)',
            student_program: 'BS Information Systems', office_id: 4, category_id: 13, priority: 'Urgent',
            subject: 'Unable to access CHMSU Student Portal: Invalid Token Error upon login',
            description: 'I cannot log in to view my pre-enrollment evaluation and current mid-term grades. The portal displays an HTTP 500 Invalid Session Token error repeatedly even after clearing browser cache.',
            is_confidential: 0, status: 'In Progress', assigned_to: 6,
            resolution_summary: null, resolution_date: null, sla_due_date: isoOffset(DAY), is_archived: 0,
            created_at: isoOffset(-DAY), updated_at: isoOffset(-6 * HOUR)
          },
          {
            id: 3, ticket_number: 'CHMSU-2026-0103', tracking_pin: '3389', student_id: 10, student_id_number: '2023-00812-F',
            student_name: 'Angela M. Oñate', student_email: 'angela.onate@chmsu.edu.ph', student_campus: 'Fortune Towne',
            student_program: 'CBA', office_id: 3, category_id: 10, priority: 'Routine',
            subject: 'Request for One-on-One Psychological Guidance & Stress Management Consultation',
            description: 'Requesting an appointment with a registered guidance counselor regarding severe anxiety during midterm presentations and academic work overload.',
            is_confidential: 1, status: 'Assigned', assigned_to: 5,
            resolution_summary: null, resolution_date: null, sla_due_date: isoOffset(2 * DAY), is_archived: 0,
            created_at: isoOffset(-2 * DAY), updated_at: isoOffset(-DAY)
          },
          {
            id: 4, ticket_number: 'CHMSU-2026-0104', tracking_pin: '8820', student_id: 11, student_id_number: '2022-02115-A',
            student_name: 'Kheishia Faith G. Mationg', student_email: 'kheishia.mationg@chmsu.edu.ph', student_campus: 'Alijis',
            student_program: 'CIT', office_id: 2, category_id: 6, priority: 'Routine',
            subject: 'RFID Student ID Card Replacement after turnstile reader malfunction',
            description: 'My student ID RFID chip stopped registering at the campus turnstile gate since last Monday. Security guards requested me to secure a replacement from OSAS.',
            is_confidential: 0, status: 'Under Review', assigned_to: 4,
            resolution_summary: null, resolution_date: null, sla_due_date: isoOffset(3 * DAY), is_archived: 0,
            created_at: isoOffset(-12 * HOUR), updated_at: isoOffset(-3 * HOUR)
          },
          {
            id: 5, ticket_number: 'CHMSU-2026-0105', tracking_pin: '9041', student_id: 9, student_id_number: '2022-01429-T',
            student_name: 'Ron Gabriel H. Baylon', student_email: 'student@chmsu.edu.ph', student_campus: 'Talisay (Main)',
            student_program: 'BS Information Systems', office_id: 8, category_id: 23, priority: 'Urgent',
            subject: 'Pre-Oral Defense Compliance Submission & Panel Review Verification',
            description: 'Submitting the complied pre-oral defense sheets for the capstone project. All panel recommendations regarding system direct scanning and table list layout have been integrated into the compliance report.',
            is_confidential: 0, status: 'Resolved', assigned_to: 8,
            resolution_summary: 'Compliance report has been reviewed by the CICS Capstone Committee. Recommendations satisfied and endorsed for final manuscript preparation.',
            resolution_date: isoOffset(-5 * HOUR), sla_due_date: isoOffset(2 * DAY), is_archived: 0,
            created_at: isoOffset(-3 * DAY), updated_at: isoOffset(-5 * HOUR)
          }
        ];
        tickets.forEach((t) => {
          batch.set(db.collection('tickets').doc(String(t.id)), t);
        });

        const timelines = [
          [1, 1, 'Ticket Submitted', 'Ron Gabriel H. Baylon', 'Concern submitted online via CHMSU-SRMS portal with tracking PIN 4912.', -4 * DAY],
          [2, 1, 'Under Review & Assigned', 'Prof. Maria Elena Santos', 'Assigned to Evaluation Officer Mr. Kevin Alcantara.', -3 * DAY],
          [3, 1, 'Status Changed to In Progress', 'Mr. Kevin Alcantara', 'Verification of course curriculum and semester grade sheets ongoing.', -2 * DAY],
          [4, 1, 'Resolution Provided', 'Mr. Kevin Alcantara', 'TOR generated, stamped, and ready for pickup at Registrar Release Window.', -DAY],
          [5, 2, 'Ticket Submitted', 'Ron Gabriel H. Baylon', 'Concern filed under MIS / IT Services.', -DAY],
          [6, 2, 'Assigned to MIS Staff', 'Engr. John Paul Silva', 'Assigned to System Administrator for authentication database check.', -12 * HOUR],
          [7, 3, 'Confidential Ticket Submitted', 'Angela M. Oñate', 'Protected under RA 10173 and RA 9258. Only Guidance Office personnel can review contents.', -2 * DAY],
          [8, 3, 'Appointment Queued', 'Dr. Carmela Fernandez, RGC', 'Scheduled initial confidential consultation.', -DAY],
          [9, 4, 'Ticket Submitted', 'Kheishia Faith G. Mationg', 'Submitted to OSAS Alijis/Talisay desk.', -12 * HOUR],
          [10, 4, 'Triaged', 'Dean Alex Ramos', 'Ticket queued for RFID re-encoding batch on Friday.', -3 * HOUR],
          [11, 5, 'Compliance Filed', 'Ron Gabriel H. Baylon', 'Uploaded Pre-Oral Defense Compliance Report.', -3 * DAY],
          [12, 5, 'Committee Review Completed', 'Dr. Allan Soriano', 'Panel verified direct webcam/document scan compliance.', -5 * HOUR]
        ];
        timelines.forEach(([id, ticket_id, action, performed_by, notes, offset]) => {
          batch.set(db.collection('ticket_timeline').doc(String(id)), {
            id, ticket_id, action, performed_by, notes, created_at: isoOffset(offset)
          });
        });

        const messages = [
          [1, 1, 9, 'Ron Gabriel H. Baylon', 'student', 'Attaching my scanned Official Receipt #893012 from Cashier for 2 TOR copies.', 0, -4 * DAY],
          [2, 1, 3, 'Mr. Kevin Alcantara', 'staff', 'Internal Note: Student scholastic grades cross-verified against CICS 2022 curriculum. All passing marks confirmed.', 1, -2 * DAY],
          [3, 1, 3, 'Mr. Kevin Alcantara', 'staff', 'Hello Ron! We have processed your TOR. It has been sealed and is ready for pickup at Window 2. Please bring a valid government ID or your student ID upon claiming.', 0, -DAY],
          [4, 2, 6, 'Engr. John Paul Silva', 'office_head', 'Hello Ron. We observed a stale session lock in the SSO authentication cache for your student ID. We are resetting your active tokens right now.', 0, -5 * HOUR],
          [5, 3, 5, 'Dr. Carmela Fernandez, RGC', 'office_head', 'Dear Angela, we have received your request with full confidentiality. We can accommodate you on Tuesday, 10:00 AM at Room 204 or via private Google Meet. Please let us know your preference.', 0, -22 * HOUR]
        ];
        messages.forEach(([id, ticket_id, user_id, sender_name, sender_role, message, is_internal, offset]) => {
          batch.set(db.collection('ticket_messages').doc(String(id)), {
            id, ticket_id, user_id, sender_name, sender_role, message, is_internal, created_at: isoOffset(offset)
          });
        });

        const feedbacks = [
          [1, 1, 5, 5, 5, 5, 'Very fast and transparent! I did not need to wait in line multiple times to know the progress of my TOR. Thank you CHMSU Registrar!', -18 * HOUR],
          [2, 5, 5, 5, 5, 5, 'Panel feedback was processed smoothly and transparently through the system.', -2 * HOUR]
        ];
        feedbacks.forEach(([id, ticket_id, rating, timeliness_rating, staff_helpfulness_rating, resolution_clarity_rating, comments, offset]) => {
          batch.set(db.collection('feedback').doc(String(ticket_id)), {
            id, ticket_id, rating, timeliness_rating, staff_helpfulness_rating, resolution_clarity_rating, comments, submitted_at: isoOffset(offset)
          });
        });

        const audits = [
          [1, 1, 'System Administrator', 'admin', 'SYSTEM_INITIALIZATION', 'System', 'CHMSU-SRMS-CORE', '127.0.0.1', 'Cloud Firestore schemas, initial offices, and default roles initialized.', -4 * DAY],
          [2, 9, 'Ron Gabriel H. Baylon', 'student', 'SUBMIT_TICKET', 'Ticket', 'CHMSU-2026-0101', '192.168.10.45', 'Submitted concern: Request for Official Transcript of Records (TOR)', -4 * DAY],
          [3, 3, 'Mr. Kevin Alcantara', 'staff', 'RESOLVE_TICKET', 'Ticket', 'CHMSU-2026-0101', '192.168.10.12', 'Resolved request CHMSU-2026-0101 with pickup notification.', -DAY],
          [4, 9, 'Ron Gabriel H. Baylon', 'student', 'SUBMIT_CSAT', 'Feedback', 'CHMSU-2026-0101', '192.168.10.45', 'Submitted 5-star CSAT evaluation for resolved ticket.', -18 * HOUR]
        ];
        audits.forEach(([id, user_id, user_name, user_role, action, target_type, target_id, ip_address, details, offset]) => {
          batch.set(db.collection('audit_logs').doc(String(id)), {
            id, user_id, user_name, user_role, action, target_type, target_id, ip_address, details, created_at: isoOffset(offset)
          });
        });

        const counters = {
          tickets: 5,
          users: 12,
          ticket_timeline: 12,
          ticket_messages: 5,
          ticket_attachments: 0,
          feedback: 2,
          audit_logs: 4
        };
        Object.entries(counters).forEach(([key, seq]) => {
          batch.set(db.collection('counters').doc(key), { seq });
        });

        await batch.commit();
        console.log('Cloud Firestore seeding completed!');
      })().catch((err) => {
        this._seedPromise = null;
        throw err;
      });

      return this._seedPromise;
    },

    async _getAll(collectionName) {
      await this.ensureSeeded();
      const snap = await this.getDb().collection(collectionName).get();
      return snap.docs.map(d => d.data());
    },

    async _fileToAttachmentData(file) {
      if (file.type && file.type.startsWith('image/')) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
          reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error(`Invalid image file: ${file.name}`));
            img.onload = () => {
              const maxDim = 1000;
              let { width, height } = img;
              if (width > maxDim || height > maxDim) {
                const ratio = Math.min(maxDim / width, maxDim / height);
                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
              }
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              canvas.getContext('2d').drawImage(img, 0, 0, width, height);
              const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
              if (dataUrl.length > MAX_SPARK_DOC_BYTES) {
                return reject(new Error(`${file.name} is too large for Firestore Spark storage. Please use a smaller image.`));
              }
              resolve({
                original_name: file.name || 'scanned_document.jpg',
                file_size: dataUrl.length,
                file_type: 'image/jpeg',
                data_url: dataUrl
              });
            };
            img.src = reader.result;
          };
          reader.readAsDataURL(file);
        });
      }

      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
        reader.onload = () => {
          const dataUrl = reader.result;
          if (dataUrl.length > MAX_SPARK_DOC_BYTES) {
            return reject(new Error(`"${file.name}" exceeds the ~550 KB Spark Firestore attachment limit. Please upload a smaller file or use the webcam scanner.`));
          }
          resolve({
            original_name: file.name,
            file_size: file.size,
            file_type: file.type || 'application/octet-stream',
            data_url: dataUrl
          });
        };
        reader.readAsDataURL(file);
      });
    },

    // Auth & Users
    async login(email, password) {
      if (!email || !password) throw new Error('Email and password are required');
      const users = await this._getAll('users');
      const user = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!user || user.password !== password) {
        throw new Error('Invalid university credentials');
      }
      let office = null;
      if (user.office_id) {
        const offices = await this._getAll('offices');
        office = offices.find(o => o.id === user.office_id) || null;
      }
      await this.logAudit(user.id, user.name, user.role, 'USER_LOGIN', 'User', user.id, `User logged in from ${user.campus || 'Main'}`);
      const safeUser = { ...user, office };
      delete safeUser.password;
      return { success: true, user: safeUser };
    },

    async register(studentData) {
      const { student_id, name, email, password, campus, college, program, year_level, phone } = studentData;
      if (!student_id || !name || !email || !password) {
        throw new Error('Student ID, Name, Email, and Password are required');
      }
      const users = await this._getAll('users');
      const cleanEmail = email.trim().toLowerCase();
      if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
        throw new Error('An account with this email already exists');
      }
      const id = await this.nextSeq('users', 12);
      const newUser = {
        id,
        student_id: student_id.trim(),
        name: name.trim(),
        email: cleanEmail,
        password,
        role: 'student',
        office_id: null,
        campus: campus || 'Talisay (Main)',
        college: college || '',
        program: program || '',
        year_level: year_level || '1st Year',
        phone: phone || '',
        is_active: 1,
        created_at: new Date().toISOString()
      };
      await this.getDb().collection('users').doc(String(id)).set(newUser);
      await this.logAudit(id, newUser.name, 'student', 'STUDENT_REGISTER', 'User', id, `Student registered with ID ${student_id}`);
      const safeUser = { ...newUser };
      delete safeUser.password;
      return { success: true, user: safeUser };
    },

    async getUsers(params = {}) {
      let users = await this._getAll('users');
      if (params.role) users = users.filter(u => u.role === params.role);
      if (params.office_id) users = users.filter(u => Number(u.office_id) === Number(params.office_id));
      return users.map(({ password, ...rest }) => rest);
    },

    // Offices & Categories
    async getOffices() {
      const [offices, categories] = await Promise.all([
        this._getAll('offices'),
        this._getAll('categories')
      ]);
      const sortedCats = [...categories].sort((a, b) => a.name.localeCompare(b.name));
      return offices
        .filter(o => o.is_active === 1)
        .sort((a, b) => a.id - b.id)
        .map(o => ({
          ...o,
          categories: sortedCats.filter(c => c.office_id === o.id)
        }));
    },

    async getCategories(officeId = null) {
      const [offices, categories] = await Promise.all([
        this._getAll('offices'),
        this._getAll('categories')
      ]);
      const officeMap = new Map(offices.map(o => [o.id, o]));
      return categories
        .filter(c => !officeId || Number(c.office_id) === Number(officeId))
        .map(c => {
          const o = officeMap.get(c.office_id);
          return {
            ...c,
            office_name: o ? o.name : '',
            office_code: o ? o.code : ''
          };
        });
    },

    // Tickets
    async getTickets(params = {}) {
      const { role, user_id, office_id, status, priority, search, limit = 100, offset = 0 } = params;
      const [tickets, offices, categories, users, feedbacks, messages, attachments] = await Promise.all([
        this._getAll('tickets'),
        this._getAll('offices'),
        this._getAll('categories'),
        this._getAll('users'),
        this._getAll('feedback'),
        this._getAll('ticket_messages'),
        this._getAll('ticket_attachments')
      ]);

      const officeMap = new Map(offices.map(o => [o.id, o]));
      const catMap = new Map(categories.map(c => [c.id, c]));
      const userMap = new Map(users.map(u => [u.id, u]));
      const feedbackMap = new Map(feedbacks.map(f => [f.ticket_id, f]));

      let list = tickets.filter(t => !t.is_archived);

      if (role === 'student' && user_id) {
        list = list.filter(t => Number(t.student_id) === Number(user_id));
      } else if ((role === 'staff' || role === 'office_head') && office_id) {
        list = list.filter(t => Number(t.office_id) === Number(office_id));
      }

      if (role !== 'admin' && Number(office_id) !== 3 && role !== 'student') {
        list = list.filter(t => !t.is_confidential || Number(t.office_id) === Number(office_id || 0));
      }

      if (status) list = list.filter(t => t.status === status);
      if (priority) list = list.filter(t => t.priority === priority);
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(t =>
          (t.ticket_number || '').toLowerCase().includes(q) ||
          (t.subject || '').toLowerCase().includes(q) ||
          (t.student_name || '').toLowerCase().includes(q) ||
          (t.student_id_number || '').toLowerCase().includes(q)
        );
      }

      list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      const sliced = list.slice(Number(offset), Number(offset) + Number(limit));

      return sliced.map(t => {
        const office = officeMap.get(t.office_id);
        const cat = catMap.get(t.category_id);
        const assigned = t.assigned_to ? userMap.get(t.assigned_to) : null;
        const fb = feedbackMap.get(t.id);
        return {
          ...t,
          office_name: office ? office.name : '',
          office_code: office ? office.code : '',
          category_name: cat ? cat.name : '',
          assigned_to_name: assigned ? assigned.name : null,
          feedback_rating: fb ? fb.rating : null,
          message_count: messages.filter(m => m.ticket_id === t.id).length,
          attachment_count: attachments.filter(a => a.ticket_id === t.id).length
        };
      });
    },

    async getTicket(id, role = '', userId = '', officeId = '') {
      const [tickets, offices, categories, users, allAtts, allMsgs, allTimeline, allFeedback] = await Promise.all([
        this._getAll('tickets'),
        this._getAll('offices'),
        this._getAll('categories'),
        this._getAll('users'),
        this._getAll('ticket_attachments'),
        this._getAll('ticket_messages'),
        this._getAll('ticket_timeline'),
        this._getAll('feedback')
      ]);

      const ticket = tickets.find(t => String(t.id) === String(id) || t.ticket_number === String(id));
      if (!ticket) throw new Error('Ticket not found');

      if (ticket.is_confidential && role !== 'admin' && role !== 'student' && Number(officeId) !== Number(ticket.office_id)) {
        throw new Error('Access restricted under RA 10173 (Data Privacy Act) for confidential records');
      }

      const office = offices.find(o => o.id === ticket.office_id);
      const cat = categories.find(c => c.id === ticket.category_id);
      const assigned = ticket.assigned_to ? users.find(u => u.id === ticket.assigned_to) : null;

      const attachments = allAtts
        .filter(a => a.ticket_id === ticket.id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const messages = allMsgs
        .filter(m => m.ticket_id === ticket.id && (role !== 'student' || !m.is_internal))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const timeline = allTimeline
        .filter(tl => tl.ticket_id === ticket.id)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const feedback = allFeedback.find(f => f.ticket_id === ticket.id) || null;

      return {
        ...ticket,
        office_name: office ? office.name : '',
        office_code: office ? office.code : '',
        office_location: office ? office.location : '',
        office_email: office ? office.email : '',
        category_name: cat ? cat.name : '',
        assigned_to_name: assigned ? assigned.name : null,
        assigned_to_email: assigned ? assigned.email : null,
        attachments,
        messages,
        timeline,
        feedback
      };
    },

    async createTicket(formData) {
      await this.ensureSeeded();
      const getVal = (k, def = '') => (formData instanceof FormData ? (formData.get(k) ?? def) : (formData[k] ?? def));
      const files = formData instanceof FormData ? formData.getAll('attachments').filter(f => f && f.size > 0) : [];

      const student_id = getVal('student_id', '');
      const student_id_number = getVal('student_id_number', 'N/A');
      const student_name = String(getVal('student_name', '')).trim();
      const student_email = String(getVal('student_email', '')).trim();
      const student_campus = getVal('student_campus', 'Talisay (Main)') || 'Talisay (Main)';
      const student_program = getVal('student_program', '');
      const office_id = Number(getVal('office_id', 0));
      const category_id = Number(getVal('category_id', 0));
      const priority = getVal('priority', 'Routine') || 'Routine';
      const subject = String(getVal('subject', '')).trim();
      const description = String(getVal('description', '')).trim();
      const is_confidential = Number(getVal('is_confidential', 0)) || 0;

      if (!student_name || !student_email || !office_id || !category_id || !subject || !description) {
        throw new Error('Please provide all required fields (Name, Email, Office, Category, Subject, Description)');
      }

      // Prepare attachments before creating ticket so oversized files fail fast
      const processedFiles = [];
      for (const file of files.slice(0, 5)) {
        processedFiles.push(await this._fileToAttachmentData(file));
      }

      const db = this.getDb();
      const offices = await this._getAll('offices');
      const office = offices.find(o => o.id === office_id);
      let baseSlaDays = office ? office.sla_days : 3;
      if (priority === 'Urgent') baseSlaDays = Math.max(1, Math.floor(baseSlaDays / 2));
      if (priority === 'Critical') baseSlaDays = 1;

      const ticketId = await this.nextSeq('tickets', 5);
      const year = new Date().getFullYear();
      const ticketNumber = `CHMSU-${year}-${String(ticketId).padStart(4, '0')}`;
      const trackingPin = String(Math.floor(1000 + Math.random() * 9000));
      const nowIso = new Date().toISOString();
      const slaDueDate = new Date(Date.now() + baseSlaDays * 24 * 60 * 60 * 1000).toISOString();

      await db.collection('tickets').doc(String(ticketId)).set({
        id: ticketId,
        ticket_number: ticketNumber,
        tracking_pin: trackingPin,
        student_id: student_id ? Number(student_id) : null,
        student_id_number: student_id_number || 'N/A',
        student_name,
        student_email,
        student_campus,
        student_program,
        office_id,
        category_id,
        priority,
        subject,
        description,
        is_confidential,
        status: 'Submitted',
        assigned_to: null,
        resolution_summary: null,
        resolution_date: null,
        sla_due_date: slaDueDate,
        is_archived: 0,
        created_at: nowIso,
        updated_at: nowIso
      });

      for (const att of processedFiles) {
        const attId = await this.nextSeq('ticket_attachments', 0);
        await db.collection('ticket_attachments').doc(String(attId)).set({
          id: attId,
          ticket_id: ticketId,
          filename: att.original_name,
          original_name: att.original_name,
          file_size: att.file_size,
          file_type: att.file_type,
          data_url: att.data_url,
          uploaded_by: student_name,
          created_at: nowIso
        });
      }

      const tlId = await this.nextSeq('ticket_timeline', 12);
      await db.collection('ticket_timeline').doc(String(tlId)).set({
        id: tlId,
        ticket_id: ticketId,
        action: 'Ticket Submitted',
        performed_by: student_name,
        notes: 'Student concern recorded. Tracking reference generated.',
        created_at: nowIso
      });

      const msgId = await this.nextSeq('ticket_messages', 5);
      await db.collection('ticket_messages').doc(String(msgId)).set({
        id: msgId,
        ticket_id: ticketId,
        user_id: student_id ? Number(student_id) : null,
        sender_name: student_name,
        sender_role: 'student',
        message: description,
        is_internal: 0,
        created_at: nowIso
      });

      await this.logAudit(
        student_id ? Number(student_id) : null,
        student_name,
        'student',
        'CREATE_TICKET',
        'Ticket',
        ticketNumber,
        `Filed concern: ${subject} with Priority: ${priority}`
      );

      return {
        success: true,
        ticket_id: ticketId,
        ticket_number: ticketNumber,
        tracking_pin: trackingPin,
        message: 'Concern successfully submitted to CHMSU Student Relationship Management System.'
      };
    },

    async updateTicket(id, data) {
      await this.ensureSeeded();
      const db = this.getDb();
      const ticketRef = db.collection('tickets').doc(String(id));
      const snap = await ticketRef.get();
      if (!snap.exists) throw new Error('Ticket not found');

      const ticket = snap.data();
      const {
        status,
        assigned_to,
        resolution_summary,
        office_id,
        notes,
        performed_by_name = 'Authorized Officer',
        performed_by_role = 'staff',
        performed_by_id
      } = data;

      const patch = { updated_at: new Date().toISOString() };
      let timelineAction = 'Ticket Updated';
      let changed = false;

      if (status && status !== ticket.status) {
        patch.status = status;
        timelineAction = `Status Changed: ${ticket.status} ➔ ${status}`;
        changed = true;
        if (status === 'Resolved' || status === 'Closed') {
          patch.resolution_date = new Date().toISOString();
        }
      }

      if (assigned_to !== undefined && Number(assigned_to || 0) !== Number(ticket.assigned_to || 0)) {
        patch.assigned_to = assigned_to ? Number(assigned_to) : null;
        changed = true;
        if (assigned_to) {
          const staffSnap = await db.collection('users').doc(String(assigned_to)).get();
          const staffName = staffSnap.exists ? staffSnap.data().name : 'Officer';
          timelineAction = `Assigned to ${staffName}`;
        }
      }

      if (office_id && Number(office_id) !== Number(ticket.office_id)) {
        patch.office_id = Number(office_id);
        changed = true;
        const offSnap = await db.collection('offices').doc(String(office_id)).get();
        timelineAction = `Re-routed to ${offSnap.exists ? offSnap.data().name : 'Department'}`;
      }

      if (resolution_summary !== undefined && resolution_summary !== ticket.resolution_summary) {
        patch.resolution_summary = String(resolution_summary).trim();
        changed = true;
      }

      if (changed) {
        await ticketRef.update(patch);
        const tlId = await this.nextSeq('ticket_timeline', 12);
        await db.collection('ticket_timeline').doc(String(tlId)).set({
          id: tlId,
          ticket_id: Number(id),
          action: timelineAction,
          performed_by: performed_by_name,
          notes: notes || resolution_summary || '',
          created_at: new Date().toISOString()
        });
        await this.logAudit(
          performed_by_id || null,
          performed_by_name,
          performed_by_role,
          'UPDATE_TICKET',
          'Ticket',
          ticket.ticket_number,
          `${timelineAction}. Note: ${notes || resolution_summary || 'N/A'}`
        );
      }

      const updatedSnap = await ticketRef.get();
      return { success: true, ticket: updatedSnap.data() };
    },

    async sendMessage(id, data) {
      await this.ensureSeeded();
      const isForm = data instanceof FormData;
      const getVal = (k, def = '') => (isForm ? (data.get(k) ?? def) : (data[k] ?? def));

      const user_id = getVal('user_id', null);
      const sender_name = getVal('sender_name', 'Participant') || 'Participant';
      const sender_role = getVal('sender_role', 'student') || 'student';
      const message = String(getVal('message', '')).trim();
      const is_internal = Number(getVal('is_internal', 0)) || 0;

      if (!message) throw new Error('Message cannot be empty');

      const db = this.getDb();
      const ticketRef = db.collection('tickets').doc(String(id));
      const snap = await ticketRef.get();
      if (!snap.exists) throw new Error('Ticket not found');
      const ticket = snap.data();

      const nowIso = new Date().toISOString();
      const msgId = await this.nextSeq('ticket_messages', 5);
      await db.collection('ticket_messages').doc(String(msgId)).set({
        id: msgId,
        ticket_id: Number(id),
        user_id: user_id ? Number(user_id) : null,
        sender_name,
        sender_role,
        message,
        is_internal,
        created_at: nowIso
      });

      const patch = { updated_at: nowIso };
      if (sender_role === 'student' && ticket.status === 'Pending Student Action') {
        patch.status = 'In Progress';
        const tlId = await this.nextSeq('ticket_timeline', 12);
        await db.collection('ticket_timeline').doc(String(tlId)).set({
          id: tlId,
          ticket_id: Number(id),
          action: 'Student Provided Response',
          performed_by: sender_name,
          notes: 'Status automatically resumed to In Progress.',
          created_at: nowIso
        });
      }
      await ticketRef.update(patch);

      await this.logAudit(
        user_id ? Number(user_id) : null,
        sender_name,
        sender_role,
        'SEND_MESSAGE',
        'Ticket',
        ticket.ticket_number,
        `Sent ${is_internal ? 'internal note' : 'message'}`
      );

      return { success: true, message_id: msgId };
    },

    async submitFeedback(id, feedbackData) {
      await this.ensureSeeded();
      const { rating, timeliness_rating, staff_helpfulness_rating, resolution_clarity_rating, comments } = feedbackData;
      if (!rating || rating < 1 || rating > 5) {
        throw new Error('Please provide a star rating between 1 and 5');
      }

      const db = this.getDb();
      const ticketRef = db.collection('tickets').doc(String(id));
      const snap = await ticketRef.get();
      if (!snap.exists) throw new Error('Ticket not found');
      const ticket = snap.data();

      const nowIso = new Date().toISOString();
      const fbId = await this.nextSeq('feedback', 2);
      await db.collection('feedback').doc(String(id)).set({
        id: fbId,
        ticket_id: Number(id),
        rating: Number(rating),
        timeliness_rating: timeliness_rating ? Number(timeliness_rating) : Number(rating),
        staff_helpfulness_rating: staff_helpfulness_rating ? Number(staff_helpfulness_rating) : Number(rating),
        resolution_clarity_rating: resolution_clarity_rating ? Number(resolution_clarity_rating) : Number(rating),
        comments: comments ? comments.trim() : '',
        submitted_at: nowIso
      });

      await ticketRef.update({ status: 'Closed', updated_at: nowIso });

      const tlId = await this.nextSeq('ticket_timeline', 12);
      await db.collection('ticket_timeline').doc(String(tlId)).set({
        id: tlId,
        ticket_id: Number(id),
        action: 'Student Satisfaction Submitted',
        performed_by: ticket.student_name,
        notes: `Overall rating: ${rating} Stars. Ticket permanently closed.`,
        created_at: nowIso
      });

      await this.logAudit(ticket.student_id, ticket.student_name, 'student', 'SUBMIT_CSAT', 'Feedback', ticket.ticket_number, `Rated ${rating} stars`);
      return { success: true, message: 'Thank you! Your feedback helps CHMSU improve university student services.' };
    },

    async reopenTicket(id, reasonData) {
      await this.ensureSeeded();
      const { reason, student_name } = reasonData;
      if (!reason || !reason.trim()) {
        throw new Error('Please provide a clear reason for reopening this concern.');
      }

      const db = this.getDb();
      const ticketRef = db.collection('tickets').doc(String(id));
      const snap = await ticketRef.get();
      if (!snap.exists) throw new Error('Ticket not found');
      const ticket = snap.data();

      const nowIso = new Date().toISOString();
      await ticketRef.update({ status: 'Reopened', updated_at: nowIso });

      const tlId = await this.nextSeq('ticket_timeline', 12);
      await db.collection('ticket_timeline').doc(String(tlId)).set({
        id: tlId,
        ticket_id: Number(id),
        action: 'Ticket Reopened by Student',
        performed_by: student_name || ticket.student_name,
        notes: reason.trim(),
        created_at: nowIso
      });

      const msgId = await this.nextSeq('ticket_messages', 5);
      await db.collection('ticket_messages').doc(String(msgId)).set({
        id: msgId,
        ticket_id: Number(id),
        user_id: ticket.student_id || null,
        sender_name: student_name || ticket.student_name,
        sender_role: 'student',
        message: `[REOPEN REQUEST]: ${reason.trim()}`,
        is_internal: 0,
        created_at: nowIso
      });

      await this.logAudit(ticket.student_id, student_name || ticket.student_name, 'student', 'REOPEN_TICKET', 'Ticket', ticket.ticket_number, `Reopened: ${reason.trim()}`);
      return { success: true, message: 'Your request has been reopened and returned to the department queue.' };
    },

    async trackTicket(ticketNumber, pin, studentId) {
      if (!ticketNumber) throw new Error('Ticket reference number is required');

      const [tickets, offices, categories, users, allTimeline, allMsgs, allAtts, allFeedback] = await Promise.all([
        this._getAll('tickets'),
        this._getAll('offices'),
        this._getAll('categories'),
        this._getAll('users'),
        this._getAll('ticket_timeline'),
        this._getAll('ticket_messages'),
        this._getAll('ticket_attachments'),
        this._getAll('feedback')
      ]);

      const raw = tickets.find(t => (t.ticket_number || '').toUpperCase() === ticketNumber.trim().toUpperCase());
      if (!raw) throw new Error('No ticket found with this reference number');

      if (pin && pin.trim() !== raw.tracking_pin) {
        if (!studentId || studentId.trim().toLowerCase() !== (raw.student_id_number || '').toLowerCase()) {
          throw new Error('Incorrect 4-digit Tracking PIN or Student ID');
        }
      }

      const office = offices.find(o => o.id === raw.office_id);
      const cat = categories.find(c => c.id === raw.category_id);
      const assigned = raw.assigned_to ? users.find(u => u.id === raw.assigned_to) : null;

      const ticket = {
        ...raw,
        office_name: office ? office.name : '',
        office_code: office ? office.code : '',
        office_location: office ? office.location : '',
        office_email: office ? office.email : '',
        category_name: cat ? cat.name : '',
        assigned_to_name: assigned ? assigned.name : null
      };

      if (ticket.is_confidential) {
        ticket.description = '[Confidential Record - Protected under RA 10173 and RA 9258]';
      }

      const timeline = allTimeline.filter(tl => tl.ticket_id === ticket.id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const messages = allMsgs.filter(m => m.ticket_id === ticket.id && !m.is_internal).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const attachments = allAtts.filter(a => a.ticket_id === ticket.id);
      const feedback = allFeedback.find(f => f.ticket_id === ticket.id) || null;

      await this.logAudit(null, 'Public Guest', 'guest', 'TRACK_TICKET', 'Ticket', ticket.ticket_number, 'Looked up request status via public tracker');
      return { ticket, timeline, messages, attachments, feedback };
    },

    // Analytics & Reporting
    async getDashboardAnalytics(officeId = null) {
      const [allTickets, offices, categories, feedbacks] = await Promise.all([
        this._getAll('tickets'),
        this._getAll('offices'),
        this._getAll('categories'),
        this._getAll('feedback')
      ]);

      const scopedTickets = officeId ? allTickets.filter(t => Number(t.office_id) === Number(officeId)) : allTickets;
      const inProgStatuses = new Set(['Under Review', 'Assigned', 'In Progress', 'Pending Student Action', 'Reopened']);
      const doneStatuses = new Set(['Resolved', 'Closed']);

      const total = scopedTickets.length;
      const submitted = scopedTickets.filter(t => t.status === 'Submitted').length;
      const inProgress = scopedTickets.filter(t => inProgStatuses.has(t.status)).length;
      const resolved = scopedTickets.filter(t => doneStatuses.has(t.status)).length;
      const urgentCount = scopedTickets.filter(t => (t.priority === 'Urgent' || t.priority === 'Critical') && !doneStatuses.has(t.status)).length;

      const scopedTicketIds = new Set(scopedTickets.map(t => t.id));
      const scopedFeedback = feedbacks.filter(f => scopedTicketIds.has(f.ticket_id));
      const totalFeedback = scopedFeedback.length;
      const avgCsat = totalFeedback > 0
        ? Number((scopedFeedback.reduce((sum, f) => sum + Number(f.rating), 0) / totalFeedback).toFixed(1))
        : 4.8;

      const departmentStats = offices.map(o => {
        const offTickets = allTickets.filter(t => t.office_id === o.id);
        return {
          id: o.id,
          name: o.name,
          code: o.code,
          total_tickets: offTickets.length,
          resolved_tickets: offTickets.filter(t => doneStatuses.has(t.status)).length,
          active_tickets: offTickets.filter(t => !doneStatuses.has(t.status)).length
        };
      }).sort((a, b) => b.total_tickets - a.total_tickets);

      const categoryStats = categories
        .filter(c => !officeId || Number(c.office_id) === Number(officeId))
        .map(c => ({
          name: c.name,
          count: scopedTickets.filter(t => t.category_id === c.id).length
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      const evaluatedSla = scopedTickets.filter(t => doneStatuses.has(t.status) && t.resolution_date);
      const withinSla = evaluatedSla.filter(t => new Date(t.resolution_date) <= new Date(t.sla_due_date)).length;
      const slaCompliance = evaluatedSla.length > 0 ? Math.round((withinSla / evaluatedSla.length) * 100) : 95;

      const officeMap = new Map(offices.map(o => [o.id, o]));
      const recentTickets = [...scopedTickets]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 6)
        .map(t => ({
          id: t.id,
          ticket_number: t.ticket_number,
          subject: t.subject,
          status: t.status,
          priority: t.priority,
          created_at: t.created_at,
          office_code: officeMap.get(t.office_id)?.code || '',
          student_name: t.student_name
        }));

      return {
        kpis: { total, submitted, inProgress, resolved, urgentCount, avgCsat, totalFeedback, slaCompliance },
        departmentStats,
        categoryStats,
        recentTickets
      };
    },

    async exportReportData() {
      const [tickets, offices, categories, feedbacks] = await Promise.all([
        this._getAll('tickets'),
        this._getAll('offices'),
        this._getAll('categories'),
        this._getAll('feedback')
      ]);

      const officeMap = new Map(offices.map(o => [o.id, o]));
      const catMap = new Map(categories.map(c => [c.id, c]));
      const fbMap = new Map(feedbacks.map(f => [f.ticket_id, f]));

      const records = tickets
        .filter(t => !t.is_archived)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(t => {
          const fb = fbMap.get(t.id);
          return {
            ticket_number: t.ticket_number,
            created_at: t.created_at,
            student_name: t.student_name,
            student_id_number: t.student_id_number,
            student_campus: t.student_campus,
            student_program: t.student_program,
            office_name: officeMap.get(t.office_id)?.name || '',
            category_name: catMap.get(t.category_id)?.name || '',
            priority: t.priority,
            subject: t.subject,
            status: t.status,
            sla_due_date: t.sla_due_date,
            resolution_date: t.resolution_date,
            resolution_summary: t.resolution_summary,
            student_csat_rating: fb ? fb.rating : '',
            student_feedback: fb ? fb.comments : ''
          };
        });

      return {
        generated_at: new Date().toISOString(),
        institution: 'Carlos Hilado Memorial State University',
        system: 'Web-Based Student Relationship Management System (CHMSU-SRMS)',
        total_records: records.length,
        records
      };
    },

    async getComplianceStatus() {
      return {
        project_title: 'Web-Based Student Relationship Management System for CHMSU',
        proponent: 'Ron Gabriel H. Baylon',
        institution: 'Carlos Hilado Memorial State University (CHMSU)',
        backend: 'Firebase Hosting + Cloud Firestore (Spark Plan)',
        proposal_objectives: [
          { id: 1, title: 'Centralized Concern Filing', status: 'Implemented', description: 'Multi-office ticket submission with custom categories and file uploads' },
          { id: 2, title: 'Reference Code & Transparent Tracking', status: 'Implemented', description: 'Unique CHMSU-2026-XXXX format with 4-digit PIN for self-service lookup' },
          { id: 3, title: 'Office Triage & Department Routing', status: 'Implemented', description: 'Route concerns between Registrar, OSAS, Guidance, Cashier, MIS, Clinic, Library, and Deans' },
          { id: 4, title: 'Two-Way Communication & Timeline', status: 'Implemented', description: 'Interactive conversation thread and full status progression history' },
          { id: 5, title: 'Citizen/Student Satisfaction Survey (CSAT)', status: 'Implemented', description: '5-star rating with timeliness, helpfulness, and clarity criteria' },
          { id: 6, title: 'Administrative Analytics & SLA Tracking', status: 'Implemented', description: 'Real-time KPIs, department workload, and SLA compliance monitoring' },
          { id: 7, title: 'Data Privacy Act (RA 10173) Controls', status: 'Implemented', description: 'Consent notice, role-based access, and Guidance session confidentiality' },
          { id: 8, title: 'Immutable Audit Trail', status: 'Implemented', description: 'Timestamped recording of all user actions, logins, status changes, and ratings' },
          { id: 9, title: 'Direct Scanning & Document Uploads', status: 'Complied', description: 'Pre-oral defense recommendation for direct document scanning and webcam capture' }
        ]
      };
    },

    async getFaqs(search = '', officeId = null) {
      const [faqs, offices] = await Promise.all([
        this._getAll('faqs'),
        this._getAll('offices')
      ]);
      const officeMap = new Map(offices.map(o => [o.id, o]));
      let list = faqs.sort((a, b) => a.id - b.id);
      if (officeId) list = list.filter(f => Number(f.office_id) === Number(officeId));
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(f =>
          f.question.toLowerCase().includes(q) ||
          f.answer.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
        );
      }
      return list.map(f => ({
        ...f,
        office_name: officeMap.get(f.office_id)?.name || '',
        office_code: officeMap.get(f.office_id)?.code || ''
      }));
    },

    async getAuditLogs(limit = 50, action = '') {
      let logs = await this._getAll('audit_logs');
      if (action) logs = logs.filter(l => l.action === action);
      return logs
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, Number(limit));
    }
  };

  window.FirebaseAPI = FirebaseAPI;
})();
