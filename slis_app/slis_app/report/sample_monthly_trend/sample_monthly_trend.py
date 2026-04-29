import frappe

def execute(filters=None):
    filters = filters or {}

    fiscal_year = filters.get("fiscal_year")

    if not fiscal_year:
        frappe.throw("Please select Financial Year")

    # Get FY dates
    from_date, to_date = frappe.db.get_value(
        "Fiscal Year",
        fiscal_year,
        ["year_start_date", "year_end_date"]
    )

    # -------------------------
    # QUERY (Lab-wise count)
    # -------------------------
    data = frappe.db.sql("""
        SELECT 
            c.login_lab_name as lab,
            COUNT(*) as total
        FROM `tabSoil Sample Collection` ssc
        LEFT JOIN `tabClients` c 
            ON ssc.client = c.name
        WHERE ssc.date_of_collection BETWEEN %s AND %s
        GROUP BY c.login_lab_name
        ORDER BY total DESC
    """, (from_date, to_date), as_dict=True)

    # -------------------------
    # COLUMNS
    # -------------------------
    columns = [
        {
            "label": "Lab",
            "fieldname": "lab",
            "fieldtype": "Data",
            "width": 300
        },
        {
            "label": "Total Samples",
            "fieldname": "total",
            "fieldtype": "Int",
            "width": 150
        }
    ]

    # -------------------------
    # CHART (Bar Chart)
    # -------------------------
    chart = {
        "data": {
            "labels": [d["lab"] for d in data],
            "datasets": [
                {
                    "name": "Samples",
                    "values": [d["total"] for d in data]
                }
            ]
        },
        "type": "bar"
    }

    return columns, data, None, chart