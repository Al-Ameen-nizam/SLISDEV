// Copyright (c) 2026, navaneeth and contributors
// For license information, please see license.txt

frappe.query_reports["Soil Analysis Dashboard"] = {
    filters: [
        {
            fieldname: "financial_year",
            label: "Financial Year",
            fieldtype: "Link",
            options: "Fiscal Year",
            reqd: 1
        }
    ]
};