# import frappe

# def execute(filters=None):
#     filters = filters or {}

#     columns = [
#         {
#             "label": "Status Category",
#             "fieldname": "status_category",
#             "fieldtype": "Data",
#             "width": 200
#         },
#         {
#             "label": "Total Samples",
#             "fieldname": "total_samples",
#             "fieldtype": "HTML",
#             "width": 150
#         }
#     ]

#     common_filters = {}

#     if filters.get("from_date") and filters.get("to_date"):
#         common_filters["date"] = [
#             "between",
#             [filters.get("from_date"), filters.get("to_date")]
#         ]
#         # Replace "date" with the actual date field in Soil Sample Collection

#     completed_filters = {
#         "status": "Completed",
#         **common_filters
#     }

#     pending_filters = {
#         "status": ["not in", ["Completed", "Draft"]],
#         **common_filters
#     }

#     completed_count = frappe.db.count(
#         "Soil Sample Collection",
#         filters=completed_filters
#     )

#     pending_count = frappe.db.count(
#         "Soil Sample Collection",
#         filters=pending_filters
#     )

#     completed_link = (
#         f'<a href="/app/soil-sample-collection?status=Completed">'
#         f'<b>{completed_count}</b></a>'
#     )

#     pending_link = (
#         f'<a href="/app/soil-sample-collection">'
#         f'<b>{pending_count}</b></a>'
#     )

#     data = [
#         {
#             "status_category": "Completed",
#             "total_samples": completed_link
#         },
#         {
#             "status_category": "Pending",
#             "total_samples": pending_link
#         }
#     ]

#     return columns, data


import frappe

def execute(filters=None):
    filters = filters or {}

    # Define standard fallback columns so the page structure initializes flawlessly
    columns = [
        {"label": "Status", "fieldname": "status", "fieldtype": "Data", "width": 150},
        {"label": "Count", "fieldname": "count", "fieldtype": "Int", "width": 100}
    ]

    # ── Core Filters & Logic ──
    common_filters = {}
    if filters.get("from_date") and filters.get("to_date"):
        common_filters["date_of_collection"] = [
            "between",
            [filters.get("from_date"), filters.get("to_date")]
        ]

    completed_filters = {"status": "Completed",                        **common_filters}
    pending_filters   = {"status": ["not in", ["Completed", "Draft"]], **common_filters}

    completed_count = frappe.db.count("Soil Sample Collection", filters=completed_filters)
    pending_count   = frappe.db.count("Soil Sample Collection", filters=pending_filters)
    total_samples = completed_count + pending_count
    
    completed_percentage = int((completed_count / total_samples * 100)) if total_samples > 0 else 0
    pending_percentage = int((pending_count / total_samples * 100)) if total_samples > 0 else 0

    # Provide fallback row data so standard table is populated if ever fallback is triggered
    data = [
        {"status": "Completed", "count": completed_count},
        {"status": "Pending", "count": pending_count}
    ]

    # Use message payload to reliably pass metrics straight to JS without relying on row scraping
    report_summary = {
        "completed": completed_count,
        "pending": pending_count,
        "total": total_samples,
        "completed_pct": completed_percentage,
        "pending_pct": pending_percentage
    }

    return columns, data, None, None, report_summary