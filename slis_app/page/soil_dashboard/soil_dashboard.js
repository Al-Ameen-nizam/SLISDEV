frappe.pages['soil-dashboard'].on_page_load = function(wrapper) {
  frappe.ui.make_app_page({
    parent: wrapper,
    title: 'Soil Intake Dashboard',
    single_column: true
  });

  $(frappe.render_template('soil_dashboard', {})).appendTo(wrapper.main);

  frappe.require(
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js',
  function() {
      load_financial_years();
  }
);

async function load_financial_years() {

    const years = await call(
        'slis_app.api.dashboard.get_financial_years'
    );

    let select = document.getElementById('fy-filter');

    select.innerHTML = years.map(y => `
        <option value="${y.name}">
            ${y.name}
        </option>
    `).join('');

    // default selection
    const current_fy = years.find(y => y.is_default);

    if (current_fy) {
        select.value = current_fy.name;
    }

    // trigger initial load
    load_all(select.value);

    // on change
    select.addEventListener('change', function() {
        load_all(this.value);
    });
}

function load_all(financial_year) {
  // Call all your existing backend methods in parallel
  Promise.all([
    call('slis_app.year.get_current_financial_year'),
    call(
    'slis_app.cum_total.get_cumulative_total_samples',
    { financial_year }
),
    call('slis_app.cum_completed.get_cumulative_completed_samples'),
    call('slis_app.cum_pen.get_cumulative_pending_samples'),
    call('slis_app.cur_fy_lab.get_lab_summary_fy'),
    call('slis_app.lab_monthly.get_monthly_lab_summary'),
  ]).then(function(results) {
    const fy         = results[0];
    const cum_total  = results[1];
    const cum_done   = results[2];
    const cum_pend   = results[3];
    const lab_fy     = results[4];
    const lab_month  = results[5];

    render_fy(fy);
    render_kpis(cum_total, cum_done, cum_pend, lab_fy);
    render_status_chart(lab_month);
    render_lab_chart(lab_fy);
    render_lab_table(lab_fy);

    document.getElementById('sync-info').textContent =
      'Last synced: ' + frappe.datetime.now_time();
  });
}

// Helper: wraps frappe.call in a Promise
function call(method, args) {
  return new Promise(function(resolve) {
    frappe.call({
      method: method,
      args: args || {},
      callback: function(r) { resolve(r.message); }
    });
  });
}

// ── Render FY label ───────────────────────────────────────────
function render_fy(fy) {
  document.getElementById('fy-display').textContent = fy || '--';
}

// ── KPI Cards ─────────────────────────────────────────────────
function render_kpis(cum_total, cum_done, cum_pend, lab_fy) {
  const cur_fy_total    = lab_fy.reduce((s, l) => s + (l.received_this_year || 0), 0);
  const cur_fy_done     = lab_fy.reduce((s, l) => s + (l.completed_this_year || 0), 0);
  const cur_fy_pending  = lab_fy.reduce((s, l) => s + (l.pending_this_year || 0), 0);
  const prev_balance    = lab_fy.reduce((s, l) => s + (l.prev_balance || 0), 0);

  const cards = [
    { label: 'Current FY total',     value: cur_fy_total,   color: '#185FA5', accent: '#378ADD' },
    { label: 'Current FY pending',   value: cur_fy_pending, color: '#854F0B', accent: '#BA7517' },
    { label: 'Current FY completed', value: cur_fy_done,    color: '#3B6D11', accent: '#639922' },
    { label: 'Prev balance',         value: prev_balance,   color: '#A32D2D', accent: '#E24B4A' },
    { label: 'Cumulative total',     value: cum_total,      color: '#3C3489', accent: '#7F77DD' },
    { label: 'Cumulative completed', value: cum_done,       color: '#0F6E56', accent: '#1D9E75' },
  ];

  document.getElementById('kpi-grid').innerHTML = cards.map(c => `
    <div style="background:#f7f7f7; border-radius:10px; padding:14px 16px; position:relative; overflow:hidden;">
      <div style="font-size:11px; color:#999; text-transform:uppercase; letter-spacing:.05em; margin-bottom:6px;">${c.label}</div>
      <div style="font-size:26px; font-weight:600; color:${c.color};">${c.value ?? '--'}</div>
      <div style="position:absolute; bottom:0; left:0; right:0; height:3px; background:${c.accent};"></div>
    </div>
  `).join('');
}

// ── Status Bar Chart (from monthly lab data) ──────────────────
function render_status_chart(lab_month) {
  const labels = lab_month.map(l => l.lab);
  const pending   = lab_month.map(l => l.pending);
  const completed = lab_month.map(l => l.completed);

  const legend = document.getElementById('status-legend');
  legend.innerHTML = `
    <span style="display:flex;align-items:center;gap:5px;font-size:11px;color:#666;">
      <span style="width:10px;height:10px;border-radius:2px;background:#BA7517;display:inline-block;"></span>Pending
    </span>
    <span style="display:flex;align-items:center;gap:5px;font-size:11px;color:#666;">
      <span style="width:10px;height:10px;border-radius:2px;background:#1D9E75;display:inline-block;"></span>Completed
    </span>`;

  new Chart(document.getElementById('statusChart'), {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'Pending',   data: pending,   backgroundColor: '#BA7517', borderRadius: 3 },
        { label: 'Completed', data: completed, backgroundColor: '#1D9E75', borderRadius: 3 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        y: { grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { size: 11 } } }
      }
    }
  });
}

// ── Lab FY Chart ───────────────────────────────────────────────
function render_lab_chart(lab_fy) {
  const labels    = lab_fy.map(l => l.lab);
  const pending   = lab_fy.map(l => l.pending_this_year);
  const completed = lab_fy.map(l => l.completed_this_year);

  document.getElementById('lab-legend').innerHTML = `
    <span style="display:flex;align-items:center;gap:5px;font-size:11px;color:#666;">
      <span style="width:10px;height:10px;border-radius:2px;background:#378ADD;display:inline-block;"></span>Received
    </span>
    <span style="display:flex;align-items:center;gap:5px;font-size:11px;color:#666;">
      <span style="width:10px;height:10px;border-radius:2px;background:#1D9E75;display:inline-block;"></span>Completed
    </span>`;

  new Chart(document.getElementById('labChart'), {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        { label: 'Pending',   data: pending,   backgroundColor: '#378ADD', borderRadius: 3 },
        { label: 'Completed', data: completed, backgroundColor: '#1D9E75', borderRadius: 3 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        y: { grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { size: 11 } } }
      }
    }
  });
}

// ── Lab Table ─────────────────────────────────────────────────
function render_lab_table(lab_fy) {
  if (!lab_fy || !lab_fy.length) {
    document.getElementById('lab-table-wrap').innerHTML =
      '<p style="color:#aaa;font-size:13px;">No data available.</p>';
    return;
  }

  const rows = lab_fy.map(l => {
    const pct = l.cumulative_total > 0
      ? Math.round((l.cumulative_completed / l.cumulative_total) * 100) : 0;
    return `<tr style="border-bottom:1px solid #f0f0f0;">
      <td style="padding:9px 10px;font-weight:500;font-size:13px;">${l.lab}</td>
      <td style="padding:9px 10px;font-size:13px;text-align:center;">${l.prev_balance}</td>
      <td style="padding:9px 10px;font-size:13px;text-align:center;">${l.received_this_year}</td>
      <td style="padding:9px 10px;font-size:13px;text-align:center;">${l.cumulative_total}</td>
      <td style="padding:9px 10px;text-align:center;">
        <span style="background:#EAF3DE;color:#3B6D11;font-size:11px;padding:3px 8px;border-radius:20px;font-weight:500;">${l.completed_this_year}</span>
      </td>
      <td style="padding:9px 10px;text-align:center;">
        <span style="background:#FAEEDA;color:#854F0B;font-size:11px;padding:3px 8px;border-radius:20px;font-weight:500;">${l.pending_this_year}</span>
      </td>
      <td style="padding:9px 10px;min-width:90px;">
        <div style="font-size:11px;color:#999;margin-bottom:3px;">${pct}%</div>
        <div style="background:#eee;border-radius:2px;height:5px;">
          <div style="width:${pct}%;background:#1D9E75;height:100%;border-radius:2px;"></div>
        </div>
      </td>
    </tr>`;
  }).join('');

  document.getElementById('lab-table-wrap').innerHTML = `
    <table style="width:100%;border-collapse:collapse;">
      <thead>
        <tr style="border-bottom:1px solid #e8e8e8;">
          <th style="font-size:11px;color:#999;text-align:left;padding:7px 10px;font-weight:500;text-transform:uppercase;">Lab</th>
          <th style="font-size:11px;color:#999;text-align:center;padding:7px 10px;font-weight:500;text-transform:uppercase;">Prev balance</th>
          <th style="font-size:11px;color:#999;text-align:center;padding:7px 10px;font-weight:500;text-transform:uppercase;">Received</th>
          <th style="font-size:11px;color:#999;text-align:center;padding:7px 10px;font-weight:500;text-transform:uppercase;">Cumulative total</th>
          <th style="font-size:11px;color:#999;text-align:center;padding:7px 10px;font-weight:500;text-transform:uppercase;">Completed</th>
          <th style="font-size:11px;color:#999;text-align:center;padding:7px 10px;font-weight:500;text-transform:uppercase;">Pending</th>
          <th style="font-size:11px;color:#999;text-align:left;padding:7px 10px;font-weight:500;text-transform:uppercase;">Completion</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}
