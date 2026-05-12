# Copyright (c) 2026, navaneeth and contributors
# For license information, please see license.txt

# import frappe


import frappe

def execute(filters=None):
    filters = filters or {}

    if not filters.get("financial_year"):
        frappe.throw("Please select Financial Year")

    # Get FY dates
    fy = frappe.db.get_value(
        "Fiscal Year",
        filters.get("financial_year"),
        ["year_start_date", "year_end_date"],
        as_dict=True
    )

    from_date = fy.year_start_date
    to_date = fy.year_end_date

    # -------------------------------
    # Client Type Data
    # -------------------------------
    client_data = frappe.db.sql("""
        SELECT 
            client_type, COUNT(*) as count
        FROM `tabSoil Sample Collection`
        WHERE date_of_collection BETWEEN %s AND %s
        GROUP BY client_type
    """, (from_date, to_date), as_dict=True)

    labels = []
    values = []

    for row in client_data:
        labels.append(row.client_type or "Unknown")
        values.append(row.count)

    # -------------------------------
    # Chart
    # -------------------------------
    chart = {
        "data": {
            "labels": labels,
            "datasets": [
                {
                    "name": "Client Type Distribution",
                    "values": values
                }
            ]
        },
        "type": "bar"
    }

    # -------------------------------
    # Summary Cards
    # -------------------------------
    summary = []

    for row in client_data:
        summary.append({
            "label": row.client_type or "Unknown",
            "value": row.count,
            "indicator": "Blue"
        })

    return [], [], None, chart, summary
