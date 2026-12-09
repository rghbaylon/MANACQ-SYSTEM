/**
 * Lightweight SVG Charting Utilities for CHMSU-SRMS Analytics
 * Pure SVG - No heavy external charting CDN dependencies needed
 */

const SRMSCharts = {
  // Render Donut Chart for Status or Priority Breakdown
  renderDonut(containerId, data, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const total = data.reduce((sum, item) => sum + item.value, 0);
    if (total === 0) {
      container.innerHTML = '<div style="padding:24px; text-align:center; color:#94a3b8; font-size:0.85rem;">No data available</div>';
      return;
    }

    const size = options.size || 180;
    const strokeWidth = options.strokeWidth || 28;
    const radius = (size - strokeWidth) / 2;
    const center = size / 2;
    const circumference = 2 * Math.PI * radius;

    let accumulatedAngle = 0;
    const paths = data.map((item, idx) => {
      const percentage = item.value / total;
      const strokeDasharray = `${percentage * circumference} ${circumference}`;
      const strokeDashoffset = -accumulatedAngle * circumference;
      accumulatedAngle += percentage;

      return `
        <circle 
          cx="${center}" 
          cy="${center}" 
          r="${radius}" 
          fill="transparent" 
          stroke="${item.color}" 
          stroke-width="${strokeWidth}" 
          stroke-dasharray="${strokeDasharray}" 
          stroke-dashoffset="${strokeDashoffset}"
          style="transition: stroke-dasharray 0.6s ease; transform: rotate(-90deg); transform-origin: 50% 50%;"
        >
          <title>${item.label}: ${item.value} (${Math.round(percentage * 100)}%)</title>
        </circle>
      `;
    }).join('');

    // Legend
    const legend = `
      <div style="display:flex; flex-direction:column; gap:8px; justify-content:center;">
        ${data.map(item => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; font-size:0.8rem;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="width:10px; height:10px; border-radius:50%; background:${item.color}; display:inline-block;"></span>
              <span style="color:#cbd5e1;">${item.label}</span>
            </div>
            <span style="font-weight:700; color:#fff;">${item.value} <span style="font-weight:400; color:#94a3b8; font-size:0.75rem;">(${Math.round((item.value / total) * 100)}%)</span></span>
          </div>
        `).join('')}
      </div>
    `;

    container.innerHTML = `
      <div style="display:flex; align-items:center; gap:24px; flex-wrap:wrap; justify-content:center;">
        <div style="position:relative; width:${size}px; height:${size}px;">
          <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
            ${paths}
          </svg>
          <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; pointer-events:none;">
            <span style="font-size:1.4rem; font-weight:800; color:#fff;">${total}</span>
            <span style="font-size:0.7rem; color:#94a3b8; text-transform:uppercase;">Tickets</span>
          </div>
        </div>
        <div style="flex:1; min-width:180px;">${legend}</div>
      </div>
    `;
  },

  // Render Horizontal Bar Chart for Office Workloads
  renderHorizontalBars(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!items || items.length === 0) {
      container.innerHTML = '<div style="padding:24px; text-align:center; color:#94a3b8;">No workload data</div>';
      return;
    }

    const maxValue = Math.max(...items.map(i => i.total_tickets || 0), 1);

    const html = items.map(item => {
      const total = item.total_tickets || 0;
      const resolved = item.resolved_tickets || 0;
      const active = item.active_tickets || 0;
      const resPct = total > 0 ? Math.round((resolved / total) * 100) : 0;
      const activePct = total > 0 ? Math.round((active / total) * 100) : 0;

      return `
        <div style="margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem; margin-bottom:5px;">
            <span style="font-weight:600; color:#e2e8f0;">${item.name} (${item.code})</span>
            <span style="color:#94a3b8;">${total} total (${resPct}% resolved)</span>
          </div>
          <div style="width:100%; height:12px; background:#1e293b; border-radius:6px; overflow:hidden; display:flex;">
            <div style="width:${resPct}%; height:100%; background:#10b981; transition:width 0.5s ease;" title="Resolved: ${resolved}"></div>
            <div style="width:${activePct}%; height:100%; background:#f59e0b; transition:width 0.5s ease;" title="Active: ${active}"></div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = html;
  },

  // Render SLA Gauge
  renderSlaGauge(containerId, percentage) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const color = percentage >= 90 ? '#10b981' : (percentage >= 75 ? '#f59e0b' : '#ef4444');

    container.innerHTML = `
      <div style="text-align:center;">
        <div style="position:relative; width:130px; height:130px; margin:0 auto 12px auto;">
          <svg width="130" height="130" viewBox="0 0 130 130">
            <circle cx="65" cy="65" r="54" fill="transparent" stroke="#1e293b" stroke-width="12" />
            <circle 
              cx="65" 
              cy="65" 
              r="54" 
              fill="transparent" 
              stroke="${color}" 
              stroke-width="12" 
              stroke-dasharray="${(percentage / 100) * 339.29} 339.29" 
              stroke-linecap="round"
              style="transform: rotate(-90deg); transform-origin: 50% 50%; transition: stroke-dasharray 0.8s ease;"
            />
          </svg>
          <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center;">
            <span style="font-size:1.6rem; font-weight:800; color:#fff;">${percentage}%</span>
            <span style="font-size:0.65rem; color:#94a3b8; text-transform:uppercase;">On-Time SLA</span>
          </div>
        </div>
        <p style="font-size:0.75rem; color:#94a3b8; line-height:1.4;">
          Target SLA under ARTA / Ease of Doing Business Standard is 90% resolution within 3 working days.
        </p>
      </div>
    `;
  }
};

window.SRMSCharts = SRMSCharts;
