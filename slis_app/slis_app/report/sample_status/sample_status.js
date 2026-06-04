frappe.query_reports["Sample Status"] = {
    filters: [
        {
            "fieldname": "from_date",
            "fieldtype": "Date",
            "label": "From Date",
            "mandatory": 0
        },
        {
            "fieldname": "to_date",
            "fieldtype": "Date",
            "label": "To Date",
            "mandatory": 0
        }
    ],

    onload: function(report) {
        // Prepare a clean, isolated canvas container directly above the report datatable
        if (!report.page.body.find('#slis-dashboard-canvas').length) {
            report.page.body.find('.report-container').before('<div id="slis-dashboard-canvas"></div>');
        }
    },

    after_datatable_render: function(report) {
        // Read the custom payload summary dictionary returned from Python
        const summary = report.raw_data.report_summary || {
            completed: 0, pending: 0, total: 0, completed_pct: 0, pending_pct: 0
        };

        const $canvas = report.page.body.find('#slis-dashboard-canvas');
        
        // Render the premium layout dashboard
        $canvas.html(`
            <style>
                .dashboard-wrapper {
                    display: flex;
                    background-color: #ffffff;
                    border-radius: 16px;
                    overflow: hidden;
                    box-shadow: 0 4px 24px rgba(0, 0, 0, 0.02);
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    margin: 20px 0;
                    border: 1px solid #f1f5f9;
                }
                .sidebar-strip {
                    width: 65px;
                    background-color: #a3c9a8;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding-top: 30px;
                    gap: 25px;
                }
                .sidebar-icon {
                    color: rgba(255, 255, 255, 0.75);
                    width: 20px;
                    height: 20px;
                }
                .sidebar-icon.active { color: #ffffff; }
                .main-canvas {
                    flex: 1;
                    padding: 35px 40px;
                    background-color: #ffffff;
                }
                .slis-header h1 {
                    font-family: "Georgia", serif;
                    font-size: 32px;
                    color: #1e293b;
                    margin: 0 0 4px 0;
                    font-weight: 600;
                }
                .slis-header p {
                    font-size: 14px;
                    color: #94a3b8;
                    margin: 0 0 30px 0;
                }
                .section-title {
                    font-size: 14px;
                    font-weight: 700;
                    color: #1e293b;
                    margin-bottom: 16px;
                    text-transform: uppercase;
                    letter-spacing: 0.5px;
                }
                .dashboard-layout-grid {
                    display: grid;
                    grid-template-columns: 1.7fr 1.3fr;
                    gap: 40px;
                }
                .cards-row {
                    display: flex;
                    gap: 20px;
                    margin-bottom: 30px;
                }
                .metric-card {
                    flex: 1;
                    border-radius: 14px;
                    padding: 22px;
                    color: #ffffff;
                    position: relative;
                    overflow: hidden;
                    text-decoration: none !important;
                    transition: transform 0.2s ease;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    min-height: 125px;
                }
                .metric-card:hover {
                    transform: translateY(-3px);
                }
                .card-completed { background: linear-gradient(135deg, #87bfa2, #6fa88b); }
                .card-pending { background: linear-gradient(135deg, #f3b074, #e59956); }
                .metric-card::after {
                    content: ""; position: absolute; bottom: -20px; left: -10%; width: 120%; height: 65px;
                    background: rgba(255, 255, 255, 0.1); border-radius: 50%;
                }
                .metric-label { font-size: 13px; font-weight: 500; opacity: 0.9; }
                .metric-value { font-size: 38px; font-weight: 700; line-height: 1; margin-bottom: 2px; z-index: 2; }
                
                .custom-list-table { display: flex; flex-direction: column; gap: 8px; }
                .list-header-row { display: grid; grid-template-columns: 2fr 1fr; padding: 0 10px 2px 10px; font-weight: 600; color: #94a3b8; font-size: 12px; }
                .list-data-row {
                    display: grid; grid-template-columns: 2fr 1fr; padding: 14px 18px;
                    background: #ffffff; border-radius: 10px; align-items: center; border: 1px solid #f1f5f9;
                }
                .status-pill { padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; width: fit-content; }
                .pill-completed { background-color: #eaf6ee; color: #4a8764; }
                .pill-pending { background-color: #fdf3eb; color: #cf7d3c; }
                
                .right-analytics-panel { padding: 15px 0 15px 35px; border-left: 1px solid #f1f5f9; display: flex; flex-direction: column; }
                .progress-block { margin-bottom: 24px; }
                .progress-header { display: flex; justify-content: space-between; font-size: 13px; font-weight: 600; color: #475569; margin-bottom: 8px; }
                .progress-track { background: #f1f5f9; height: 6px; border-radius: 10px; overflow: hidden; }
                .progress-fill { height: 100%; border-radius: 10px; }
            </style>

            <div class="dashboard-wrapper">
                <div class="sidebar-strip">
                    <svg class="sidebar-icon active" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" /></svg>
                    <svg class="sidebar-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                </div>

                <div class="main-canvas">
                    <div class="slis-header">
                        <h1>Good Day, Team</h1>
                        <p>Welcome to your Soil Laboratory Information System management panel.</p>
                    </div>

                    <div class="dashboard-layout-grid">
                        <div>
                            <div class="section-title">Analytics Overview</div>
                            <div class="cards-row">
                                <a href="/app/soil-sample-collection?status=Completed" class="metric-card card-completed">
                                    <span class="metric-label">Completed Samples</span>
                                    <span class="metric-value">\${summary.completed}</span>
                                </a>
                                <a href="/app/soil-sample-collection" class="metric-card card-pending">
                                    <span class="metric-label">Pending Review</span>
                                    <span class="metric-value">\${summary.pending}</span>
                                </a>
                            </div>

                            <div class="section-title">Samples Overview List</div>
                            <div class="custom-list-table">
                                <div class="list-header-row">
                                    <div>Status Category</div>
                                    <div>Total Volume</div>
                                </div>
                                <div class="list-data-row">
                                    <div><span class="status-pill pill-completed">✅ Completed</span></div>
                                    <div style="font-weight: 600; color: #334155;">\${summary.completed} Samples</div>
                                </div>
                                <div class="list-data-row">
                                    <div><span class="status-pill pill-pending">⏳ Pending</span></div>
                                    <div style="font-weight: 600; color: #334155;">\${summary.pending} Samples</div>
                                </div>
                            </div>
                        </div>

                        <div class="right-analytics-panel">
                            <div class="section-title" style="margin-bottom: 20px;">Distribution Ratio</div>
                            
                            <div class="progress-block">
                                <div class="progress-header">
                                    <span>Completed Volume</span>
                                    <span style="color: #6fa88b;">\${summary.completed}/\${summary.total}</span>
                                </div>
                                <div class="progress-track">
                                    <div class="progress-fill" style="width: \${summary.completed_pct}%; background-color: #87bfa2;"></div>
                                </div>
                            </div>

                            <div class="progress-block">
                                <div class="progress-header">
                                    <span>Pending Processing</span>
                                    <span style="color: #e59956;">\${summary.pending}/\${summary.total}</span>
                                </div>
                                <div class="progress-track">
                                    <div class="progress-fill" style="width: \${summary.pending_pct}%; background-color: #f3b074;"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `);

        // Safely hide the fallback raw datatable box completely from view
        report.page.body.find('.report-container').hide();
    }
};