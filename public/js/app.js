/**
 * CHMSU Student Relationship Management System (CHMSU-SRMS)
 * Main Application Controller
 */

const App = {
  // Application State
  currentUser: null,
  currentRoleKey: 'student',
  currentTicket: null,
  offices: [],
  categories: [],
  attachedFiles: [],
  selectedCsatRating: 5,
  webcamStream: null,

  // Demo Personas
  personas: {
    student: {
      id: 9,
      student_id: '2022-01429-T',
      name: 'Ron Gabriel H. Baylon',
      email: 'student@chmsu.edu.ph',
      role: 'student',
      office_id: null,
      campus: 'Talisay (Main)',
      college: 'College of Information & Communications Technology',
      program: 'BS Information Systems - 4th Year',
      displayRole: 'BS Information Systems (Student)'
    },
    registrar: {
      id: 2,
      student_id: null,
      name: 'Prof. Maria Elena Santos',
      email: 'registrar@chmsu.edu.ph',
      role: 'office_head',
      office_id: 1,
      campus: 'Talisay (Main)',
      college: 'Registrar',
      program: 'Registrar Records',
      displayRole: 'University Registrar Head'
    },
    osas: {
      id: 4,
      student_id: null,
      name: 'Dean Alex Ramos',
      email: 'osas@chmsu.edu.ph',
      role: 'office_head',
      office_id: 2,
      campus: 'Talisay (Main)',
      college: 'OSAS',
      program: 'Student Welfare',
      displayRole: 'Dean of Student Affairs (OSAS)'
    },
    guidance: {
      id: 5,
      student_id: null,
      name: 'Dr. Carmela Fernandez, RGC',
      email: 'guidance@chmsu.edu.ph',
      role: 'office_head',
      office_id: 3,
      campus: 'Talisay (Main)',
      college: 'Guidance Center',
      program: 'Psychological Services',
      displayRole: 'Head Guidance Counselor'
    },
    mis: {
      id: 6,
      student_id: null,
      name: 'Engr. John Paul Silva',
      email: 'mis@chmsu.edu.ph',
      role: 'office_head',
      office_id: 4,
      campus: 'Talisay (Main)',
      college: 'MIS',
      program: 'IT Infrastructure',
      displayRole: 'MIS / IT Director'
    },
    admin: {
      id: 1,
      student_id: null,
      name: 'Dr. Roberto Gomez',
      email: 'admin@chmsu.edu.ph',
      role: 'admin',
      office_id: null,
      campus: 'Talisay (Main)',
      college: 'Administration',
      program: 'Office of the University President',
      displayRole: 'University Superadmin / Director'
    }
  },

  // Initialize Application
  async init() {
    this.bindEvents();
    this.switchPersona('student');
    await this.loadOfficesAndCategories();
    this.renderComplianceMatrix();
    this.setupCsatStars();
    this.navigateTo('view-landing');
  },

  // Event Listeners
  bindEvents() {
    // Nav Items
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const viewId = item.dataset.view;
        this.navigateTo(viewId);
      });
    });

    // Mobile Nav Toggle
    const mobileBtn = document.getElementById('mobileNavBtn');
    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => {
        document.getElementById('navLinks').classList.toggle('mobile-open');
      });
    }

    // Role Switcher Buttons
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.role;
        this.switchPersona(role);
      });
    });

    // Submit Concern Form
    const submitForm = document.getElementById('submitConcernForm');
    if (submitForm) {
      submitForm.addEventListener('submit', (e) => this.handleSubmitConcern(e));
    }

    // File Input change
    const fileInput = document.getElementById('inputAttachments');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    }
  },

  // Switch Active Persona
  switchPersona(roleKey) {
    this.currentRoleKey = roleKey;
    this.currentUser = this.personas[roleKey];

    // Update switcher buttons UI
    document.querySelectorAll('.role-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.role === roleKey);
    });

    // Update Header Display
    document.getElementById('userNameDisplay').textContent = this.currentUser.name;
    document.getElementById('userRoleDisplay').textContent = this.currentUser.displayRole;
    document.getElementById('userAvatar').textContent = this.currentUser.name.split(' ').map(n => n[0]).slice(0, 2).join('');

    // Pre-fill form if student
    if (this.currentUser.role === 'student') {
      const nameInput = document.getElementById('inputStudentName');
      const idInput = document.getElementById('inputStudentIdNumber');
      const emailInput = document.getElementById('inputStudentEmail');
      const collegeInput = document.getElementById('inputCollege');
      const progInput = document.getElementById('inputProgram');

      if (nameInput) nameInput.value = this.currentUser.name;
      if (idInput) idInput.value = this.currentUser.student_id;
      if (emailInput) emailInput.value = this.currentUser.email;
      if (collegeInput) collegeInput.value = this.currentUser.college;
      if (progInput) progInput.value = this.currentUser.program;
    }

    // Adjust Nav Visibility based on Role
    this.updateNavForRole();

    this.showToast(`Switched persona to: ${this.currentUser.name} (${this.currentUser.displayRole})`, 'info');

    // Refresh active view data
    const activeView = document.querySelector('.view-section.active');
    if (activeView) {
      this.refreshCurrentView(activeView.id);
    }
  },

  updateNavForRole() {
    const isStudent = this.currentUser.role === 'student';
    const isStaffOrHead = this.currentUser.role === 'staff' || this.currentUser.role === 'office_head';
    const isAdmin = this.currentUser.role === 'admin';

    const navStudent = document.getElementById('navStudentPortal');
    const navOffice = document.getElementById('navOfficeTriage');
    const navAdmin = document.getElementById('navAdminDashboard');
    const navAudit = document.getElementById('navAudit');

    if (navStudent) navStudent.style.display = isStudent || isAdmin ? 'flex' : 'none';
    if (navOffice) navOffice.style.display = isStaffOrHead || isAdmin ? 'flex' : 'none';
    if (navAdmin) navAdmin.style.display = isAdmin ? 'flex' : 'none';
    if (navAudit) navAudit.style.display = isAdmin || isStaffOrHead ? 'flex' : 'none';
  },

  // View Navigation
  navigateTo(viewId, params = {}) {
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.view === viewId);
    });

    const targetSection = document.getElementById(viewId);
    if (targetSection) {
      targetSection.classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      this.refreshCurrentView(viewId, params);
    }

    // Close mobile nav if open
    const navLinks = document.getElementById('navLinks');
    if (navLinks) navLinks.classList.remove('mobile-open');
  },

  async refreshCurrentView(viewId, params = {}) {
    switch (viewId) {
      case 'view-submit':
        if (params.office) {
          const officeSelect = document.getElementById('inputOffice');
          const matchedOffice = this.offices.find(o => o.code === params.office);
          if (matchedOffice && officeSelect) {
            officeSelect.value = matchedOffice.id;
            this.onOfficeSelected(matchedOffice.id);
          }
        }
        break;

      case 'view-student-portal':
        await this.renderStudentTickets();
        break;

      case 'view-office-triage':
        await this.renderTriageTickets();
        break;

      case 'view-admin-dashboard':
        await this.renderAnalytics();
        break;

      case 'view-faqs':
        await this.loadFaqs();
        break;

      case 'view-audit':
        await this.loadAuditLogs();
        break;

      case 'view-compliance':
        this.renderComplianceMatrix();
        break;
    }
  },

  // Load Offices & Categories
  async loadOfficesAndCategories() {
    try {
      this.offices = await API.getOffices();
      const officeSelect = document.getElementById('inputOffice');
      const triageOfficeSelect = document.getElementById('triageOfficeFilter');

      if (officeSelect) {
        officeSelect.innerHTML = '<option value="">-- Select Responsible Office --</option>' +
          this.offices.map(o => `<option value="${o.id}">${o.name} (${o.campus})</option>`).join('');
      }

      if (triageOfficeSelect) {
        triageOfficeSelect.innerHTML = '<option value="">All Departments</option>' +
          this.offices.map(o => `<option value="${o.id}">${o.name}</option>`).join('');
      }
    } catch (err) {
      this.showToast('Failed to load university offices', 'error');
    }
  },

  onOfficeSelected(officeId) {
    const categorySelect = document.getElementById('inputCategory');
    if (!categorySelect) return;

    if (!officeId) {
      categorySelect.innerHTML = '<option value="">-- Select Office First --</option>';
      return;
    }

    const office = this.offices.find(o => o.id === Number(officeId));
    if (office && office.categories) {
      categorySelect.innerHTML = office.categories.map(c => 
        `<option value="${c.id}">${c.name} ${c.is_confidential ? '🔒 (Confidential)' : ''}</option>`
      ).join('');

      // Auto check confidential if guidance
      const confCheckbox = document.getElementById('inputConfidential');
      if (confCheckbox) {
        confCheckbox.checked = office.code === 'GUIDANCE';
      }
    }
  },

  // Handle Form Submission
  async handleSubmitConcern(event) {
    event.preventDefault();

    const submitBtn = document.getElementById('btnSubmitTicket');
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Submitting Request...';

    try {
      const formData = new FormData();
      formData.append('student_id', this.currentUser.role === 'student' ? this.currentUser.id : '');
      formData.append('student_id_number', document.getElementById('inputStudentIdNumber').value);
      formData.append('student_name', document.getElementById('inputStudentName').value);
      formData.append('student_email', document.getElementById('inputStudentEmail').value);
      formData.append('student_campus', document.getElementById('inputCampus').value);
      formData.append('student_college', document.getElementById('inputCollege').value);
      formData.append('student_program', document.getElementById('inputProgram').value);
      formData.append('office_id', document.getElementById('inputOffice').value);
      formData.append('category_id', document.getElementById('inputCategory').value);
      formData.append('priority', document.getElementById('inputPriority').value);
      formData.append('subject', document.getElementById('inputSubject').value);
      formData.append('description', document.getElementById('inputDescription').value);
      formData.append('is_confidential', document.getElementById('inputConfidential').checked ? 1 : 0);

      // Append real attached files & camera snapshots
      const fileInput = document.getElementById('inputAttachments');
      if (fileInput && fileInput.files) {
        for (let i = 0; i < fileInput.files.length; i++) {
          formData.append('attachments', fileInput.files[i]);
        }
      }

      this.attachedFiles.forEach((f, idx) => {
        formData.append('attachments', f, f.name || `scanned_document_${idx + 1}.png`);
      });

      const res = await API.createTicket(formData);

      this.showToast(`Request filed! Ref No: ${res.ticket_number} (PIN: ${res.tracking_pin})`, 'success');

      // Clear Form & Attachments
      event.target.reset();
      this.attachedFiles = [];
      document.getElementById('attachedFilesList').innerHTML = '';

      // Direct to Tracking View with details prefilled
      document.getElementById('trackTicketNumber').value = res.ticket_number;
      document.getElementById('trackPin').value = res.tracking_pin;
      this.navigateTo('view-track');
      await this.fetchTrackingDetails(res.ticket_number, res.tracking_pin);
    } catch (err) {
      this.showToast(err.message || 'Error submitting concern', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>🚀 Submit Concern & Generate Reference</span>';
    }
  },

  // File selection & Scanner Attachment preview
  handleFileSelect(e) {
    const list = document.getElementById('attachedFilesList');
    if (!list) return;
    list.innerHTML = '';

    const files = e.target.files;
    for (let i = 0; i < files.length; i++) {
      const pill = document.createElement('span');
      pill.className = 'badge';
      pill.style.cssText = 'background:rgba(255,255,255,0.1); padding:4px 8px; border-radius:6px; font-size:0.75rem;';
      pill.textContent = `📎 ${files[i].name} (${Math.round(files[i].size / 1024)} KB)`;
      list.appendChild(pill);
    }
  },

  // ---------------------------------------------------------------------------
  // WEBCAM / DIRECT SCANNER (PRE-ORAL DEFENSE RECOMMENDATION)
  // ---------------------------------------------------------------------------
  async showScannerModal() {
    const modal = document.getElementById('scannerModal');
    modal.classList.add('active');

    const video = document.getElementById('webcamVideo');
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        this.webcamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = this.webcamStream;
      } else {
        throw new Error('Webcam not supported on this browser');
      }
    } catch (err) {
      console.warn('Camera access unavailable, running simulation fallback:', err.message);
      // Fallback: draw animated placeholder in video
      video.poster = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="%231e293b"/><text x="50%" y="50%" fill="%2394a3b8" text-anchor="middle" font-size="14">📷 Document Scanner Ready (Click Snap Photo)</text></svg>';
    }
  },

  captureSnapshot() {
    const video = document.getElementById('webcamVideo');
    const canvas = document.getElementById('snapshotCanvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');

    if (this.webcamStream) {
      ctx.drawImage(video, 0, 0, 640, 480);
    } else {
      // Create synthetic document scan representation
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 640, 480);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px serif';
      ctx.fillText('CARLOS HILADO MEMORIAL STATE UNIVERSITY', 60, 60);
      ctx.font = '14px sans-serif';
      ctx.fillText('Official Clearance / Document Scan Snapshot', 60, 95);
      ctx.strokeStyle = '#006837';
      ctx.lineWidth = 4;
      ctx.strokeRect(40, 30, 560, 420);
      ctx.fillStyle = '#64748b';
      ctx.fillText(`Scanned: ${new Date().toLocaleString()}`, 60, 130);
      ctx.fillText(`Proponent: Ron Gabriel H. Baylon (Pre-Oral Compliance)`, 60, 155);
    }

    canvas.toBlob((blob) => {
      const file = new File([blob], `document_scan_${Date.now()}.png`, { type: 'image/png' });
      this.attachedFiles.push(file);

      const list = document.getElementById('attachedFilesList');
      if (list) {
        const pill = document.createElement('span');
        pill.className = 'badge';
        pill.style.cssText = 'background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.4); padding:4px 8px; border-radius:6px; font-size:0.75rem;';
        pill.textContent = `📷 Scanned Document Snapshot (${Math.round(file.size / 1024)} KB)`;
        list.appendChild(pill);
      }

      this.showToast('Document scanned and attached successfully!', 'success');
      this.closeScannerModal();
    }, 'image/png');
  },

  closeScannerModal() {
    if (this.webcamStream) {
      this.webcamStream.getTracks().forEach(t => t.stop());
      this.webcamStream = null;
    }
    const modal = document.getElementById('scannerModal');
    if (modal) modal.classList.remove('active');
  },

  // ---------------------------------------------------------------------------
  // PUBLIC TRACK REQUEST
  // ---------------------------------------------------------------------------
  async handleTrackSubmit(event) {
    event.preventDefault();
    const ticketNumber = document.getElementById('trackTicketNumber').value.trim();
    const pin = document.getElementById('trackPin').value.trim();
    await this.fetchTrackingDetails(ticketNumber, pin);
  },

  async fetchTrackingDetails(ticketNumber, pin) {
    const container = document.getElementById('trackingResultContainer');
    container.style.display = 'block';
    container.innerHTML = '<div style="text-align:center; padding:30px; color:#94a3b8;">Loading request progress...</div>';

    try {
      const res = await API.trackTicket(ticketNumber, pin, pin);
      const { ticket, timeline, messages, feedback } = res;

      // Status Stepper Active Step
      const steps = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Closed'];
      let currentStepIdx = 0;
      if (ticket.status === 'Under Review') currentStepIdx = 1;
      else if (ticket.status === 'Assigned' || ticket.status === 'In Progress' || ticket.status === 'Pending Student Action') currentStepIdx = 2;
      else if (ticket.status === 'Resolved') currentStepIdx = 3;
      else if (ticket.status === 'Closed') currentStepIdx = 4;

      container.innerHTML = `
        <div class="card-panel">
          <div class="panel-header">
            <div>
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="ticket-number-badge">${ticket.ticket_number}</span>
                <span class="status-badge ${ticket.status.toLowerCase().replace(/\s+/g, '-')}">${ticket.status}</span>
                <span class="priority-pill priority-${ticket.priority.toLowerCase()}">${ticket.priority}</span>
              </div>
              <h3 style="font-size:1.25rem; font-weight:700; color:#fff; margin-top:8px;">${ticket.subject}</h3>
            </div>
            <button class="btn btn-primary btn-sm" onclick="App.openTicketModal(${ticket.id})">Open Interactive Workspace</button>
          </div>

          <!-- Stepper -->
          <div class="ticket-stepper">
            ${steps.map((st, i) => `
              <div class="step-node ${i <= currentStepIdx ? (i === currentStepIdx ? 'active' : 'completed') : ''}">
                <div class="step-circle">${i < currentStepIdx ? '✓' : i + 1}</div>
                <div class="step-title">${st}</div>
              </div>
            `).join('')}
          </div>

          <!-- Details Grid -->
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:14px; background:var(--slate-900); padding:16px; border-radius:var(--radius-md); border:1px solid rgba(255,255,255,0.06); margin-bottom:20px; font-size:0.825rem;">
            <div>
              <span style="color:#94a3b8;">Department:</span>
              <div style="font-weight:700; color:#fff;">${ticket.office_name}</div>
            </div>
            <div>
              <span style="color:#94a3b8;">Category:</span>
              <div style="font-weight:700; color:#fff;">${ticket.category_name}</div>
            </div>
            <div>
              <span style="color:#94a3b8;">SLA Target Due:</span>
              <div style="font-weight:700; color:#fbbf24;">${new Date(ticket.sla_due_date).toLocaleDateString()}</div>
            </div>
            <div>
              <span style="color:#94a3b8;">Assigned Officer:</span>
              <div style="font-weight:700; color:#fff;">${ticket.assigned_to_name || 'Department Triage Officer'}</div>
            </div>
          </div>

          <!-- Official Resolution Summary if Available -->
          ${ticket.resolution_summary ? `
            <div style="background:rgba(16,185,129,0.15); border:1px solid rgba(16,185,129,0.3); padding:16px; border-radius:var(--radius-md); margin-bottom:20px;">
              <div style="font-weight:700; color:#6ee7b7; margin-bottom:4px;">✅ Official University Resolution:</div>
              <div style="font-size:0.875rem; color:#e2e8f0; line-height:1.5;">${ticket.resolution_summary}</div>
            </div>
          ` : ''}

          <!-- Timeline Activity Stream -->
          <div style="margin-top:20px;">
            <div class="form-label">Activity Progress Stream:</div>
            <div class="timeline-stream">
              ${timeline.map(item => `
                <div class="timeline-item">
                  <div class="timeline-dot"></div>
                  <div class="timeline-title">${item.action} <span class="timeline-meta">• by ${item.performed_by} (${new Date(item.created_at).toLocaleString()})</span></div>
                  <div class="timeline-notes">${item.notes || ''}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `
        <div class="card-panel" style="text-align:center; padding:30px; border-color:rgba(239,68,68,0.3);">
          <div style="font-size:2rem; margin-bottom:10px;">❌</div>
          <div style="font-weight:700; color:#fca5a5; font-size:1.1rem;">Ticket Not Found or Access Denied</div>
          <p style="font-size:0.85rem; color:#cbd5e1; margin-top:6px;">${err.message}. Please check your reference code or tracking PIN.</p>
        </div>
      `;
    }
  },

  // ---------------------------------------------------------------------------
  // STUDENT PORTAL TICKETS
  // ---------------------------------------------------------------------------
  async renderStudentTickets() {
    const tableBody = document.getElementById('studentTicketsBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px; color:#94a3b8;">Loading concerns...</td></tr>';

    try {
      const search = document.getElementById('studentSearchInput')?.value || '';
      const status = document.getElementById('studentStatusFilter')?.value || '';

      const tickets = await API.getTickets({
        role: 'student',
        user_id: this.currentUser.id,
        search,
        status
      });

      if (tickets.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:28px; color:#94a3b8;">No concerns found. Click "+ File New Request" to submit one.</td></tr>';
        return;
      }

      tableBody.innerHTML = tickets.map(t => `
        <tr onclick="App.openTicketModal(${t.id})">
          <td><span class="ticket-number-badge">${t.ticket_number}</span></td>
          <td>${t.office_code} - ${t.office_name}</td>
          <td>${t.category_name}</td>
          <td style="font-weight:600; color:#fff;">${t.subject}</td>
          <td><span class="priority-pill priority-${t.priority.toLowerCase()}">${t.priority}</span></td>
          <td><span class="status-badge ${t.status.toLowerCase().replace(/\s+/g, '-')}">${t.status}</span></td>
          <td style="font-size:0.75rem; color:#94a3b8;">${new Date(t.created_at).toLocaleDateString()}</td>
          <td>
            <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); App.openTicketModal(${t.id})">
              View
            </button>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#ef4444;">${err.message}</td></tr>`;
    }
  },

  // ---------------------------------------------------------------------------
  // OFFICE TRIAGE & QUEUE
  // ---------------------------------------------------------------------------
  async renderTriageTickets() {
    const tableBody = document.getElementById('triageTicketsBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:20px; color:#94a3b8;">Loading department requests...</td></tr>';

    try {
      const search = document.getElementById('triageSearchInput')?.value || '';
      const office_id = document.getElementById('triageOfficeFilter')?.value || (this.currentUser.role !== 'admin' ? this.currentUser.office_id : '');
      const status = document.getElementById('triageStatusFilter')?.value || '';
      const priority = document.getElementById('triagePriorityFilter')?.value || '';

      const tickets = await API.getTickets({
        role: this.currentUser.role,
        office_id,
        status,
        priority,
        search
      });

      if (tickets.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:28px; color:#94a3b8;">No matching tickets in queue.</td></tr>';
        return;
      }

      tableBody.innerHTML = tickets.map(t => {
        const isOverdue = new Date(t.sla_due_date) < new Date() && t.status !== 'Resolved' && t.status !== 'Closed';

        return `
          <tr onclick="App.openTicketModal(${t.id})">
            <td>
              <span class="ticket-number-badge">${t.ticket_number}</span>
              ${t.is_confidential ? '<span title="Confidential Guidance Record">🔒</span>' : ''}
            </td>
            <td>
              <div style="font-weight:600; color:#fff;">${t.student_name}</div>
              <div style="font-size:0.7rem; color:#94a3b8;">${t.student_id_number || 'N/A'} • ${t.student_campus}</div>
            </td>
            <td><span class="badge" style="background:rgba(255,255,255,0.08); padding:2px 6px; border-radius:4px;">${t.office_code}</span></td>
            <td style="font-weight:600; color:#fff; max-width:240px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${t.subject}
            </td>
            <td><span class="priority-pill priority-${t.priority.toLowerCase()}">${t.priority}</span></td>
            <td><span class="status-badge ${t.status.toLowerCase().replace(/\s+/g, '-')}">${t.status}</span></td>
            <td style="font-size:0.75rem; color:#cbd5e1;">${t.assigned_to_name || '<em style="color:#f59e0b;">Unassigned</em>'}</td>
            <td style="font-size:0.75rem; color:${isOverdue ? '#ef4444' : '#94a3b8'}; font-weight:${isOverdue ? '700' : '400'};">
              ${new Date(t.sla_due_date).toLocaleDateString()} ${isOverdue ? '⚠️ Overdue' : ''}
            </td>
            <td>
              <button class="btn btn-outline btn-sm" onclick="event.stopPropagation(); App.openTicketModal(${t.id})">
                Manage
              </button>
            </td>
          </tr>
        `;
      }).join('');
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#ef4444;">${err.message}</td></tr>`;
    }
  },

  refreshTriage() {
    this.renderTriageTickets();
    this.showToast('Department ticket queue refreshed', 'info');
  },

  // ---------------------------------------------------------------------------
  // TICKET DETAIL WORKSPACE MODAL
  // ---------------------------------------------------------------------------
  async openTicketModal(ticketId) {
    try {
      const ticket = await API.getTicket(ticketId, this.currentUser.role, this.currentUser.id, this.currentUser.office_id);
      this.currentTicket = ticket;

      const modal = document.getElementById('ticketModal');
      modal.classList.add('active');

      document.getElementById('modalTicketNumber').textContent = ticket.ticket_number;
      document.getElementById('modalSubject').textContent = ticket.subject;
      document.getElementById('modalStudentName').textContent = ticket.student_name;
      document.getElementById('modalStudentId').textContent = `${ticket.student_id_number || 'N/A'} • ${ticket.student_campus} (${ticket.student_program || ''})`;
      document.getElementById('modalOfficeName').textContent = `${ticket.office_name} (${ticket.office_code})`;
      document.getElementById('modalAssignedOfficer').textContent = ticket.assigned_to_name || 'Unassigned (In Office Triage)';
      document.getElementById('modalSlaDue').textContent = `${new Date(ticket.sla_due_date).toLocaleDateString()} (${ticket.priority} SLA)`;
      document.getElementById('modalDescription').textContent = ticket.description;

      // Status Badge
      const statusBadge = document.getElementById('modalStatusBadge');
      statusBadge.className = `status-badge ${ticket.status.toLowerCase().replace(/\s+/g, '-')}`;
      statusBadge.textContent = ticket.status;

      // Priority Badge
      const prioBadge = document.getElementById('modalPriorityBadge');
      prioBadge.className = `priority-pill priority-${ticket.priority.toLowerCase()}`;
      prioBadge.textContent = ticket.priority;

      // Confidential Badge
      const confBadge = document.getElementById('modalConfidentialBadge');
      confBadge.innerHTML = ticket.is_confidential ? '<span style="color:#f59e0b; font-size:0.75rem; font-weight:700;">🔒 Confidential (RA 10173 Protected)</span>' : '';

      // Update Stepper
      this.updateModalStepper(ticket.status);

      // Attachments
      const attContainer = document.getElementById('modalAttachmentsContainer');
      if (ticket.attachments && ticket.attachments.length > 0) {
        attContainer.innerHTML = ticket.attachments.map((a, idx) => {
          if (a.data_url) {
            return `
              <button type="button" onclick="App.openAttachment(${idx})" class="badge" style="background:rgba(255,255,255,0.1); color:#fff; border:none; cursor:pointer; padding:4px 10px; border-radius:6px; display:inline-flex; align-items:center; gap:6px;">
                📎 ${a.original_name} (${Math.round(a.file_size / 1024)} KB)
              </button>
            `;
          }
          return `
            <a href="/uploads/${a.filename}" target="_blank" class="badge" style="background:rgba(255,255,255,0.1); color:#fff; text-decoration:none; padding:4px 10px; border-radius:6px; display:inline-flex; align-items:center; gap:6px;">
              📎 ${a.original_name} (${Math.round(a.file_size / 1024)} KB)
            </a>
          `;
        }).join('');
      } else {
        attContainer.innerHTML = '<span style="color:#64748b; font-size:0.75rem;">No file attachments</span>';
      }

      // Staff Toolbar Display
      const staffToolbar = document.getElementById('staffActionToolbar');
      const isStaffOrAdmin = this.currentUser.role === 'staff' || this.currentUser.role === 'office_head' || this.currentUser.role === 'admin';
      staffToolbar.style.display = isStaffOrAdmin ? 'block' : 'none';

      if (isStaffOrAdmin) {
        document.getElementById('actionStatusSelect').value = ticket.status;
        document.getElementById('actionResolutionNote').value = ticket.resolution_summary || '';

        // Populate staff assignees
        await this.populateStaffAssignDropdown(ticket.office_id, ticket.assigned_to);
      }

      // Internal Note Checkbox (Only staff/admin can post internal notes)
      const internalNoteWrap = document.getElementById('internalNoteToggleContainer');
      if (internalNoteWrap) {
        internalNoteWrap.style.display = isStaffOrAdmin ? 'block' : 'none';
      }

      // Student Feedback trigger panel if resolved
      const feedbackPanel = document.getElementById('studentFeedbackTriggerPanel');
      const isStudent = this.currentUser.role === 'student';
      if (feedbackPanel) {
        feedbackPanel.style.display = (isStudent && (ticket.status === 'Resolved' || ticket.status === 'Closed') && !ticket.feedback) ? 'block' : 'none';
      }

      // Render Messages
      this.renderConversationMessages(ticket.messages || []);
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  updateModalStepper(status) {
    const steps = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Closed'];
    let curIdx = 0;
    if (status === 'Under Review') curIdx = 1;
    else if (status === 'Assigned' || status === 'In Progress' || status === 'Pending Student Action') curIdx = 2;
    else if (status === 'Resolved') curIdx = 3;
    else if (status === 'Closed') curIdx = 4;

    const nodeIds = ['stepSubmitted', 'stepReview', 'stepProgress', 'stepResolved', 'stepClosed'];
    nodeIds.forEach((id, idx) => {
      const el = document.getElementById(id);
      if (el) {
        el.className = `step-node ${idx <= curIdx ? (idx === curIdx ? 'active' : 'completed') : ''}`;
      }
    });
  },

  async populateStaffAssignDropdown(officeId, currentAssignedId) {
    const select = document.getElementById('actionAssignSelect');
    if (!select) return;

    try {
      const users = await API.getUsers({ office_id: officeId });
      select.innerHTML = '<option value="">-- Unassigned --</option>' +
        users.map(u => `<option value="${u.id}" ${u.id === currentAssignedId ? 'selected' : ''}>${u.name} (${u.role})</option>`).join('');
    } catch (err) {
      select.innerHTML = '<option value="">-- Unassigned --</option>';
    }
  },

  renderConversationMessages(messages) {
    const container = document.getElementById('modalConversationThread');
    document.getElementById('modalMessageCount').textContent = `${messages.length} messages`;

    if (messages.length === 0) {
      container.innerHTML = '<div style="text-align:center; padding:18px; color:#64748b; font-size:0.8rem;">No messages in thread yet.</div>';
      return;
    }

    container.innerHTML = messages.map(m => `
      <div class="message-bubble ${m.is_internal ? 'internal' : (m.sender_role === 'student' ? 'student' : 'staff')}">
        <div class="message-header">
          <span class="message-sender">
            ${m.sender_name} 
            ${m.is_internal ? '<span style="color:#d97706; font-size:0.7rem; font-weight:700;">[INTERNAL NOTE]</span>' : ''}
          </span>
          <span class="message-time">${new Date(m.created_at).toLocaleString()}</span>
        </div>
        <div class="message-text">${m.message}</div>
      </div>
    `).join('');

    container.scrollTop = container.scrollHeight;
  },

  // Apply Status / Staff Update
  async applyTicketUpdate() {
    if (!this.currentTicket) return;

    const newStatus = document.getElementById('actionStatusSelect').value;
    const assignedTo = document.getElementById('actionAssignSelect').value;
    const resolutionSummary = document.getElementById('actionResolutionNote').value;

    try {
      await API.updateTicket(this.currentTicket.id, {
        status: newStatus,
        assigned_to: assignedTo ? Number(assignedTo) : null,
        resolution_summary: resolutionSummary,
        performed_by_name: this.currentUser.name,
        performed_by_role: this.currentUser.role,
        performed_by_id: this.currentUser.id,
        notes: resolutionSummary
      });

      this.showToast('Ticket updated successfully', 'success');
      await this.openTicketModal(this.currentTicket.id);

      // Refresh triage list
      this.renderTriageTickets();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Send Message in Thread
  async handleSendMessage(event) {
    event.preventDefault();
    if (!this.currentTicket) return;

    const textInput = document.getElementById('modalNewMessageText');
    const message = textInput.value.trim();
    if (!message) return;

    const isInternal = document.getElementById('modalIsInternalNote')?.checked ? 1 : 0;

    try {
      await API.sendMessage(this.currentTicket.id, {
        user_id: this.currentUser.id,
        sender_name: this.currentUser.name,
        sender_role: this.currentUser.role,
        message,
        is_internal: isInternal
      });

      textInput.value = '';
      if (document.getElementById('modalIsInternalNote')) {
        document.getElementById('modalIsInternalNote').checked = false;
      }

      await this.openTicketModal(this.currentTicket.id);
      this.showToast('Message sent to conversation thread', 'success');
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // ---------------------------------------------------------------------------
  // CITIZEN / STUDENT SATISFACTION (CSAT) SURVEY
  // ---------------------------------------------------------------------------
  setupCsatStars() {
    const starContainer = document.getElementById('csatStars');
    if (!starContainer) return;

    const stars = starContainer.querySelectorAll('.star');
    stars.forEach(star => {
      star.addEventListener('click', () => {
        const rating = Number(star.dataset.rating);
        this.setCsatRating(rating);
      });
      star.addEventListener('mouseenter', () => {
        const rating = Number(star.dataset.rating);
        stars.forEach(s => s.classList.toggle('hovered', Number(s.dataset.rating) <= rating));
      });
    });

    starContainer.addEventListener('mouseleave', () => {
      stars.forEach(s => s.classList.remove('hovered'));
    });

    this.setCsatRating(5);
  },

  setCsatRating(rating) {
    this.selectedCsatRating = rating;
    const stars = document.querySelectorAll('#csatStars .star');
    stars.forEach(s => s.classList.toggle('selected', Number(s.dataset.rating) <= rating));

    const labels = {
      5: '5 Stars - Outstanding & Highly Satisfied',
      4: '4 Stars - Very Satisfied',
      3: '3 Stars - Satisfied / Acceptable',
      2: '2 Stars - Needs Improvement',
      1: '1 Star - Unsatisfactory'
    };
    document.getElementById('ratingLabel').textContent = labels[rating] || `${rating} Stars`;
  },

  showCsatModal() {
    document.getElementById('csatModal').classList.add('active');
  },

  async handleCsatSubmit(event) {
    event.preventDefault();
    if (!this.currentTicket) return;

    try {
      await API.submitFeedback(this.currentTicket.id, {
        rating: this.selectedCsatRating,
        timeliness_rating: Number(document.getElementById('csatTimeliness').value),
        staff_helpfulness_rating: Number(document.getElementById('csatHelpfulness').value),
        resolution_clarity_rating: Number(this.selectedCsatRating),
        comments: document.getElementById('csatComments').value
      });

      this.closeModal('csatModal');
      this.showToast('Thank you! Your feedback has been recorded for CHED/ARTA compliance.', 'success');
      await this.openTicketModal(this.currentTicket.id);
      this.renderStudentTickets();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  showReopenModal() {
    const reason = prompt('Please enter the reason for reopening this concern:');
    if (!reason || !reason.trim()) return;

    API.reopenTicket(this.currentTicket.id, {
      reason: reason.trim(),
      student_name: this.currentUser.name
    }).then(() => {
      this.showToast('Ticket reopened and returned to department queue.', 'info');
      this.openTicketModal(this.currentTicket.id);
      this.renderStudentTickets();
    }).catch(err => this.showToast(err.message, 'error'));
  },

  // ---------------------------------------------------------------------------
  // ANALYTICS & EXECUTIVE DASHBOARD
  // ---------------------------------------------------------------------------
  async renderAnalytics() {
    try {
      const data = await API.getDashboardAnalytics();
      const { kpis, departmentStats } = data;

      document.getElementById('kpiTotal').textContent = kpis.total;
      document.getElementById('kpiActive').textContent = kpis.inProgress;
      document.getElementById('kpiUrgent').textContent = kpis.urgentCount;
      document.getElementById('kpiResolved').textContent = kpis.resolved;
      document.getElementById('kpiCsat').textContent = `${kpis.avgCsat} ★`;
      document.getElementById('kpiCsatTotal').textContent = `Based on ${kpis.totalFeedback} student ratings`;

      // Status Donut Chart
      SRMSCharts.renderDonut('chartStatusContainer', [
        { label: 'Submitted (New)', value: kpis.submitted, color: '#3b82f6' },
        { label: 'In Progress', value: kpis.inProgress, color: '#f59e0b' },
        { label: 'Resolved / Closed', value: kpis.resolved, color: '#10b981' }
      ]);

      // SLA Gauge
      SRMSCharts.renderSlaGauge('chartSlaContainer', kpis.slaCompliance);

      // Office Workload Bars
      SRMSCharts.renderHorizontalBars('chartWorkloadContainer', departmentStats);
    } catch (err) {
      this.showToast('Failed to load university analytics', 'error');
    }
  },

  // ---------------------------------------------------------------------------
  // FAQS & KNOWLEDGE BASE
  // ---------------------------------------------------------------------------
  async loadFaqs(search = '') {
    const container = document.getElementById('faqsListContainer');
    if (!container) return;

    try {
      const faqs = await API.getFaqs(search);
      if (faqs.length === 0) {
        container.innerHTML = '<div style="padding:20px; text-align:center; color:#94a3b8;">No matching questions found in knowledge base.</div>';
        return;
      }

      container.innerHTML = faqs.map(f => `
        <div style="background:var(--slate-800); border:1px solid rgba(255,255,255,0.08); border-radius:var(--radius-md); padding:16px;">
          <div style="font-weight:700; color:#fff; font-size:0.95rem; display:flex; justify-content:space-between; align-items:center;">
            <span>❓ ${f.question}</span>
            <span class="badge" style="background:rgba(0,104,55,0.25); color:#6ee7b7; font-size:0.7rem;">${f.office_code || 'General'}</span>
          </div>
          <div style="margin-top:8px; font-size:0.85rem; color:#cbd5e1; line-height:1.5;">
            ${f.answer}
          </div>
        </div>
      `).join('');
    } catch (err) {
      container.innerHTML = '<div style="color:#ef4444;">Failed to load FAQs</div>';
    }
  },

  searchFaqs(keyword) {
    this.loadFaqs(keyword);
  },

  // ---------------------------------------------------------------------------
  // AUDIT TRAIL (RA 10173 & Section 3.4.1 #12)
  // ---------------------------------------------------------------------------
  async loadAuditLogs() {
    const tableBody = document.getElementById('auditBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:18px; color:#94a3b8;">Loading audit trail...</td></tr>';

    try {
      const logs = await API.getAuditLogs(30);
      if (logs.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#94a3b8;">No audit records yet.</td></tr>';
        return;
      }
      tableBody.innerHTML = logs.map(l => `
        <tr>
          <td style="font-size:0.75rem; color:#94a3b8; white-space:nowrap;">${new Date(l.created_at).toLocaleString()}</td>
          <td style="font-weight:600; color:#fff;">${l.user_name}</td>
          <td><span class="badge" style="background:rgba(255,255,255,0.08); padding:2px 6px; border-radius:4px; font-size:0.7rem;">${l.user_role}</span></td>
          <td style="font-family:monospace; color:#6ee7b7; font-size:0.75rem;">${l.action}</td>
          <td>${l.target_type}: ${l.target_id || '--'}</td>
          <td style="font-family:monospace; font-size:0.75rem; color:#94a3b8;">${l.ip_address}</td>
          <td style="font-size:0.8rem; color:#cbd5e1;">${l.details || ''}</td>
        </tr>
      `).join('');
    } catch (err) {
      tableBody.innerHTML = `<tr><td colspan="7" style="color:#ef4444;">${err.message}</td></tr>`;
    }
  },

  // ---------------------------------------------------------------------------
  // CAPSTONE DEFENSE COMPLIANCE MATRIX
  // ---------------------------------------------------------------------------
  renderComplianceMatrix() {
    const tbody = document.getElementById('complianceMatrixBody');
    if (!tbody) return;

    const complianceData = [
      {
        req: 'Document Scanning & Uploading (Pre-Oral Panel Recommendation)',
        action: 'Direct system scanning via Webcam/Camera capture and instant image snapshot attachment directly in browser form.',
        module: 'Submit Concern Modal & Camera Tool',
        status: 'Complied'
      },
      {
        req: 'Streamlined Table List Layout for Triage',
        action: 'Implemented full table list view with real-time status filtering, priority badges, and SLA due date countdown.',
        module: 'Department Triage Queue',
        status: 'Complied'
      },
      {
        req: 'Centralized Concern Filing (Section 3.4.1 #2)',
        action: 'Multi-office student concern submission form with office-specific categorization and priority classification.',
        module: 'Student Submission Portal',
        status: 'Complied'
      },
      {
        req: 'Request Tracking with Unique Reference Code (Section 3.4.1 #4)',
        action: 'Unique CHMSU-2026-XXXX reference generation with 4-digit PIN for self-service lookups without requiring login.',
        module: 'Public Track Status Hub',
        status: 'Complied'
      },
      {
        req: 'Office Assignment & Status Monitoring (Section 3.4.1 #5, #6)',
        action: 'Office heads and triage officers can assign specific personnel, advance status milestones, and log resolutions.',
        module: 'Office Workspace & Stepper',
        status: 'Complied'
      },
      {
        req: 'Citizen/Student Satisfaction Survey (CSAT) (Section 3.4.1 #13)',
        action: 'Mandatory 5-star rating with timeliness, courtesy, and resolution clarity evaluation criteria post-resolution.',
        module: 'CSAT Modal & Feedback DB',
        status: 'Complied'
      },
      {
        req: 'Data Privacy Act of 2012 (RA 10173) Controls (Section 3.12)',
        action: 'Privacy consent notice, Guidance session confidentiality lock, role-based visibility, and access restrictions.',
        module: 'Security & Access Control Layer',
        status: 'Complied'
      },
      {
        req: 'Immutable Audit Trail (Section 3.4.1 #12)',
        action: 'Timestamped chronological recording of user logins, submissions, status transitions, and evaluations.',
        module: 'Audit Trail & Privacy Section',
        status: 'Complied'
      }
    ];

    tbody.innerHTML = complianceData.map(c => `
      <tr>
        <td style="font-weight:600; color:#fff;">${c.req}</td>
        <td style="color:#cbd5e1; font-size:0.825rem;">${c.action}</td>
        <td><span class="badge" style="background:rgba(255,255,255,0.08); padding:3px 8px; border-radius:6px; font-size:0.75rem;">${c.module}</span></td>
        <td><span class="badge" style="background:rgba(16,185,129,0.2); color:#6ee7b7; border:1px solid rgba(16,185,129,0.4); padding:3px 8px; border-radius:6px; font-weight:700; font-size:0.75rem;">✓ ${c.status}</span></td>
      </tr>
    `).join('');
  },

  // ---------------------------------------------------------------------------
  // PRINTABLE OFFICIAL REPORT
  // ---------------------------------------------------------------------------
  async showPrintReportModal() {
    const modal = document.getElementById('printReportModal');
    const content = document.getElementById('printReportContent');
    modal.classList.add('active');

    content.innerHTML = '<div style="text-align:center; padding:30px;">Generating formal report...</div>';

    try {
      const data = await API.getDashboardAnalytics();
      const reportData = await API.exportReport('json');

      content.innerHTML = `
        <div style="text-align:center; border-bottom:2px solid #006837; padding-bottom:14px; margin-bottom:20px;">
          <h2 style="color:#006837; font-size:1.4rem; margin-bottom:2px;">CARLOS HILADO MEMORIAL STATE UNIVERSITY</h2>
          <p style="font-size:0.85rem; color:#475569;">Talisay (Main) • Fortune Towne • Binalbagan • Alijis Campuses</p>
          <h3 style="font-size:1.15rem; color:#0f172a; margin-top:8px;">STUDENT RELATIONSHIP MANAGEMENT SYSTEM (CHMSU-SRMS)</h3>
          <p style="font-size:0.85rem; color:#64748b; font-style:italic;">Operational Accomplishment & Defense Compliance Report</p>
        </div>

        <div style="margin-bottom:18px; font-size:0.85rem; line-height:1.5;">
          <p><strong>Proponent:</strong> Ron Gabriel H. Baylon (BS Information Systems)</p>
          <p><strong>Generated Date:</strong> ${new Date().toLocaleString()}</p>
          <p><strong>System Status:</strong> Deployed & Operational across 8 Core University Units</p>
        </div>

        <h4 style="color:#006837; margin:14px 0 8px 0; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">1. Operational Performance Metrics</h4>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:10px; margin-bottom:18px; text-align:center;">
          <div style="border:1px solid #cbd5e1; padding:8px; border-radius:4px;">
            <div style="font-size:1.2rem; font-weight:bold; color:#006837;">${data.kpis.total}</div>
            <div style="font-size:0.75rem; color:#64748b;">Total Submissions</div>
          </div>
          <div style="border:1px solid #cbd5e1; padding:8px; border-radius:4px;">
            <div style="font-size:1.2rem; font-weight:bold; color:#0284c7;">${data.kpis.inProgress}</div>
            <div style="font-size:0.75rem; color:#64748b;">Active In-Progress</div>
          </div>
          <div style="border:1px solid #cbd5e1; padding:8px; border-radius:4px;">
            <div style="font-size:1.2rem; font-weight:bold; color:#16a34a;">${data.kpis.resolved}</div>
            <div style="font-size:0.75rem; color:#64748b;">Resolved Cases</div>
          </div>
          <div style="border:1px solid #cbd5e1; padding:8px; border-radius:4px;">
            <div style="font-size:1.2rem; font-weight:bold; color:#d97706;">${data.kpis.avgCsat} ★</div>
            <div style="font-size:0.75rem; color:#64748b;">Citizen CSAT Score</div>
          </div>
        </div>

        <h4 style="color:#006837; margin:14px 0 8px 0; border-bottom:1px solid #e2e8f0; padding-bottom:4px;">2. Summary of Recent Student Concerns</h4>
        <table style="width:100%; border-collapse:collapse; font-size:0.8rem; margin-bottom:20px;">
          <thead>
            <tr style="background:#f1f5f9; text-align:left;">
              <th style="padding:6px; border:1px solid #cbd5e1;">Ref No.</th>
              <th style="padding:6px; border:1px solid #cbd5e1;">Student</th>
              <th style="padding:6px; border:1px solid #cbd5e1;">Office</th>
              <th style="padding:6px; border:1px solid #cbd5e1;">Subject</th>
              <th style="padding:6px; border:1px solid #cbd5e1;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${(reportData.records || []).slice(0, 10).map(r => `
              <tr>
                <td style="padding:6px; border:1px solid #cbd5e1; font-family:monospace;">${r.ticket_number}</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${r.student_name}</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${r.office_name}</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${r.subject}</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${r.status}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div style="margin-top:30px; display:flex; justify-content:space-between; font-size:0.85rem;">
          <div>
            <p>Prepared by:</p>
            <br><br>
            <p style="font-weight:bold; border-top:1px solid #000; display:inline-block; padding-top:4px;">RON GABRIEL H. BAYLON</p>
            <p style="font-size:0.75rem; color:#64748b;">Project Proponent</p>
          </div>
          <div>
            <p>Endorsed by:</p>
            <br><br>
            <p style="font-weight:bold; border-top:1px solid #000; display:inline-block; padding-top:4px;">DR. ALLAN SORIANO</p>
            <p style="font-size:0.75rem; color:#64748b;">Dean, College of Information & Communications Technology</p>
          </div>
        </div>
      `;
    } catch (err) {
      content.innerHTML = `<div style="color:red;">Error: ${err.message}</div>`;
    }
  },

  async exportCsvReport() {
    try {
      await API.downloadCsvReport();
      this.showToast('Downloading CHMSU-SRMS Compliance CSV Report...', 'success');
    } catch (err) {
      this.showToast(err.message || 'Failed to export CSV report', 'error');
    }
  },

  openAttachment(idx) {
    const att = this.currentTicket?.attachments?.[idx];
    if (!att) return;
    if (!att.data_url) {
      window.open(`/uploads/${att.filename}`, '_blank');
      return;
    }
    fetch(att.data_url)
      .then(res => res.blob())
      .then(blob => {
        const blobUrl = URL.createObjectURL(blob);
        window.open(blobUrl, '_blank');
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
      })
      .catch(() => this.showToast('Unable to open attachment preview', 'error'));
  },

  // Modal close utility
  closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.remove('active');
  },

  // Toast Notification
  showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = { success: '✅', error: '⚠️', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
};

// Auto-run when DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

window.App = App;
