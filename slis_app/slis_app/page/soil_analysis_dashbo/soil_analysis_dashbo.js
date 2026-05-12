frappe.pages['soil-analysis-dashbo'].on_page_load = function(wrapper) {

    let page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Soil Analysis Dashboard',
        single_column: true
    });

    // -------- Financial Year Filter --------
    let fy = page.add_field({
        label: 'Financial Year',
        fieldtype: 'Link',
        fieldname: 'financial_year',
        options: 'Fiscal Year',
        default: frappe.defaults.get_default("fiscal_year"),
        change: function() {
            load_data(fy.get_value());
        }
    });

    // -------- Layout --------
    let container = $(`
        <div>
            <div id="kpi-row" style="display:flex; gap:15px; margin-top:20px;"></div>
            <div id="chart" style="margin-top:40px;"></div>
        </div>
    `);

    $(wrapper).find('.layout-main-section').append(container);

    // -------- Load Data --------
    function load_data(financial_year) {
        if (!financial_year) return;

        frappe.call({
            method: "slis_app.api.dashboard.get_dashboard_data",
            args: { financial_year: financial_year },
            callback: function(r) {

                let d = r.message;

                render_kpi(d.kpis);
                render_chart(d.kpis);
            }
        });
    }

    // -------- KPI Render --------
    function render_kpi(data) {

        let html = `
            <div class="kpi-box">Prev<br><b>${data.prev_balance}</b></div>
            <div class="kpi-box">Received<br><b>${data.received}</b></div>
            <div class="kpi-box">Cumulative<br><b>${data.cumulative}</b></div>
            <div class="kpi-box">Completed<br><b style="color:green">${data.completed}</b></div>
            <div class="kpi-box">Pending<br><b style="color:red">${data.pending}</b></div>
        `;

        $("#kpi-row").html(html);
    }

    // -------- Chart --------
    function render_chart(data) {

        $("#chart").html("");

        new frappe.Chart("#chart", {
            data: {
                labels: ["Completed", "Pending"],
                datasets: [
                    {
                        values: [data.completed, data.pending]
                    }
                ]
            },
            type: 'donut'
        });
    }

    // Initial Load
    load_data(fy.get_value());
};