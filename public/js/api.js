/**
 * CHMSU-SRMS Client API Service
 */

const API = {
  baseUrl: '/api',

  isFirebaseMode() {
    return Boolean(window.FirebaseAPI && window.FirebaseAPI.isEnabled());
  },

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = options.headers || {};

    if (!(options.body instanceof FormData) && options.body && typeof options.body === 'object') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, { ...options, headers });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
      }
      return data;
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err.message);
      throw err;
    }
  },

  // Auth & Roles
  async login(email, password) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.login(email, password);
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
  },

  async register(studentData) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.register(studentData);
    return this.request('/auth/register', {
      method: 'POST',
      body: studentData
    });
  },

  async getUsers(params = {}) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getUsers(params);
    const query = new URLSearchParams(params).toString();
    return this.request(`/auth/users?${query}`);
  },

  // Offices & Categories
  async getOffices() {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getOffices();
    return this.request('/offices');
  },

  async getCategories(officeId = null) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getCategories(officeId);
    const endpoint = officeId ? `/categories?office_id=${officeId}` : '/categories';
    return this.request(endpoint);
  },

  // Tickets
  async getTickets(params = {}) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getTickets(params);
    const query = new URLSearchParams(params).toString();
    return this.request(`/tickets?${query}`);
  },

  async getTicket(id, role = '', userId = '', officeId = '') {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getTicket(id, role, userId, officeId);
    const query = new URLSearchParams({ role, user_id: userId, office_id: officeId }).toString();
    return this.request(`/tickets/${id}?${query}`);
  },

  async createTicket(formData) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.createTicket(formData);
    return this.request('/tickets', {
      method: 'POST',
      body: formData
    });
  },

  async updateTicket(id, data) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.updateTicket(id, data);
    return this.request(`/tickets/${id}`, {
      method: 'PATCH',
      body: data
    });
  },

  async sendMessage(id, data) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.sendMessage(id, data);
    return this.request(`/tickets/${id}/messages`, {
      method: 'POST',
      body: data
    });
  },

  async submitFeedback(id, feedbackData) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.submitFeedback(id, feedbackData);
    return this.request(`/tickets/${id}/feedback`, {
      method: 'POST',
      body: feedbackData
    });
  },

  async reopenTicket(id, reasonData) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.reopenTicket(id, reasonData);
    return this.request(`/tickets/${id}/reopen`, {
      method: 'POST',
      body: reasonData
    });
  },

  async trackTicket(ticketNumber, pin, studentId) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.trackTicket(ticketNumber, pin, studentId);
    return this.request('/tickets/track', {
      method: 'POST',
      body: {
        ticket_number: ticketNumber,
        tracking_pin: pin,
        student_id_number: studentId
      }
    });
  },

  // Analytics & Reports
  async getDashboardAnalytics(officeId = null) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getDashboardAnalytics(officeId);
    const endpoint = officeId ? `/analytics/dashboard?office_id=${officeId}` : '/analytics/dashboard';
    return this.request(endpoint);
  },

  async exportReport(format = 'json') {
    if (this.isFirebaseMode()) return window.FirebaseAPI.exportReportData();
    return this.request(`/reports/export?format=${encodeURIComponent(format)}`);
  },

  async downloadCsvReport() {
    if (!this.isFirebaseMode()) {
      window.open('/api/reports/export?format=csv', '_blank');
      return;
    }

    const reportData = await window.FirebaseAPI.exportReportData();
    const rows = reportData.records || [];
    const csvText = rows.length === 0
      ? 'No records found'
      : [
          Object.keys(rows[0]).join(','),
          ...rows.map(r => Object.values(r).map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
        ].join('\n');

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'CHMSU-SRMS-Compliance-Report.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async getComplianceStatus() {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getComplianceStatus();
    return this.request('/compliance/status');
  },

  // FAQs & Audit
  async getFaqs(search = '', officeId = null) {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getFaqs(search, officeId);
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (officeId) params.append('office_id', officeId);
    return this.request(`/faqs?${params.toString()}`);
  },

  async getAuditLogs(limit = 50, action = '') {
    if (this.isFirebaseMode()) return window.FirebaseAPI.getAuditLogs(limit, action);
    const params = new URLSearchParams({ limit });
    if (action) params.append('action', action);
    return this.request(`/audit-logs?${params.toString()}`);
  }
};

window.API = API;
