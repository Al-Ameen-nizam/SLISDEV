// Copyright (c) 2026, navaneeth and contributors
// For license information, please see license.txt
frappe.query_reports["Client Type Dashboard"] = {
    filters: [
        {
            fieldname: "financial_year",
            label: "Financial Year",
            fieldtype: "Link",
            options: "Fiscal Year",
            reqd: 1,
            default: frappe.defaults.get_default("fiscal_year")
        }
    ]
};
