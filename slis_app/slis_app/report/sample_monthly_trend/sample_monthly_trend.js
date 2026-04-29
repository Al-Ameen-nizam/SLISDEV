// Copyright (c) 2026, navaneeth and contributors
// For license information, please see license.txt
frappe.query_reports["Sample Lab Wise Analysis"] = {
    "filters": [
        {
            "fieldname": "fiscal_year",
            "label": "Financial Year",
            "fieldtype": "Link",
            "options": "Fiscal Year",
            "reqd": 1
        }
    ]
};