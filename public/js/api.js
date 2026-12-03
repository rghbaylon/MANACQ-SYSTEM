/**
 * CHMSU-SRMS Client API Service
 */

const API = {
  baseUrl: '/api',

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
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password }
    });
  },

  async register(studentData) {
    return this.request('/auth/register', {
      method: 'POST',
      body: studentData
    });
  },

  async getUsers(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/auth/users?${query}`);
  },

  // Offices & Categories
  async getOffices() {
    return this.request('/offices');
  },

  async getCategories(officeId = null) {
    const endpoint = officeId ? `/categories?office_id=${officeId}` : '/categories';
    return this.request(endpoint);
  },

  // Tickets
  async getTickets(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/tickets?${query}`);
  },

  async getTicket(id, role = '', userId = '', officeId = '') {
    const query = new URLSearchParams({ role, user_id: userId, office_id: officeId }).toString();
    return this.request(`/tickets/${id}?${query}`);
  },

  async createTicket(formData) {
    return this.request('/tickets', {
      method: 'POST',
      body: formData
    });
  },

  async updateTicket(id, data) {
    return this.request(`/tickets/${id}`, {
      method: 'PATCH',
      body: data
    });
  },

  async sendMessage(id, data) {
    const isFormData = data instanceof FormData;
    return this.request(`/tickets/${id}/messages`, {
      method: 'POST',
      body: data
    });
  },

  async submitFeedback(id, feedbackData) {
    return this.request(`/tickets/${id}/feedback`, {
      method: 'POST',
      body: feedbackData
    });
  },

  async reopenTicket(id, reasonData) {
    return this.request(`/tickets/${id}/reopen`, {
      method: 'POST',
      body: reasonData
    });
  },

  async trackTicket(ticketNumber, pin, studentId) {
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
    const endpoint = officeId ? `/analytics/dashboard?office_id=${officeId}` : '/analytics/dashboard';
    return this.request(endpoint);
  },

  async getComplianceStatus() {
    return this.request('/compliance/status');
  },

  // FAQs & Audit
  async getFaqs(search = '', officeId = null) {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (officeId) params.append('office_id', officeId);
    return this.request(`/faqs?${params.toString()}`);
  },

  async getAuditLogs(limit = 50, action = '') {
    const params = new URLSearchParams({ limit });
    if (action) params.append('action', action);
    return this.request(`/audit-logs?${params.toString()}`);
  }
};

window.API = API;
