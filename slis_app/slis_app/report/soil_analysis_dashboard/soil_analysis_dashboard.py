# Copyright (c) 2026, navaneeth and contributors
# For license information, please see license.txt

# import frappe


import frappe

def execute(filters=None):
    filters = filters or {}

    if not filters.get("financial_year"):
        frappe.throw("Please select Financial Year")

    # Get Financial Year Dates
    fy = frappe.db.get_value(
        "Fiscal Year",
        filters.get("financial_year"),
        ["year_start_date", "year_end_date"],
        as_dict=True
    )

    from_date = fy.year_start_date
    to_date = fy.year_end_date

    # -------------------------------
    # Previous Balance (Before FY & Pending)
    # -------------------------------
    prev_balance = frappe.db.count("Soil Sample Collection", {
        "date_of_collection": ["<", from_date],
        "status": ["!=", "Completed"]
    })

    # -------------------------------
    # Samples Received (Current FY)
    # -------------------------------
    current_samples = frappe.db.count("Soil Sample Collection", {
        "date_of_collection": ["between", [from_date, to_date]]
    })

    # -------------------------------
    # Completed (Current FY)
    # -------------------------------
    completed = frappe.db.count("Soil Sample Collection", {
        "date_of_collection": ["between", [from_date, to_date]],
        "status": "Completed"
    })

    # -------------------------------
    # Pending (Current FY)
    # -------------------------------
    pending = frappe.db.count("Soil Sample Collection", {
        "date_of_collection": ["between", [from_date, to_date]],
        "status": ["!=", "Completed"]
    })

    # -------------------------------
    # Cumulative
    # -------------------------------
    cumulative_total = prev_balance + current_samples

    # -------------------------------
    # CHART
    # -------------------------------
    chart = {
        "data": {
            "labels": ["Completed", "Pending"],
            "datasets": [
                {
                    "name": "Analysis Status",
                    "values": [completed, pending]
                }
            ]
        },
        "type": "donut"
    }

    # -------------------------------
    # SUMMARY (Dashboard Cards)
    # -------------------------------
    summary = [
        {"label": "Financial Year", "value": filters.get("financial_year"), "indicator": "Blue"},
        {"label": "Previous Balance", "value": prev_balance, "indicator": "Orange"},
        {"label": "Samples Received", "value": current_samples, "indicator": "Green"},
        {"label": "Cumulative Total", "value": cumulative_total, "indicator": "Purple"},
        {"label": "Completed", "value": completed, "indicator": "Green"},
        {"label": "Pending", "value": pending, "indicator": "Red"}
    ]

    # No table needed → dashboard style
    return [], [], None, chart, summary