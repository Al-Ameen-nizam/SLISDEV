# apps/slis_app/slis_app/bulk_entry_api.py
import frappe
import json

@frappe.whitelist()
def get_testing_batch_dataset(batch_id):
    """
    Assembles a targeted batch package containing complex formulas and 
    associated child variable definitions from the master record.
    """
    # 1. Pull Parent Profile Details using the exact database column names
    batch_meta = frappe.db.get_value(
        "SLIS Testing Btach", 
        batch_id, 
        ["name", "test_parmter", "assigned_ra"], 
        as_dict=1
    )
    
    if not batch_meta:
        return None

    test_package_name = batch_meta.test_parmter
    formula_string = frappe.db.get_value("Soil Test Package", test_package_name, "formula") or "raw_reading"
    
    # 2. Extract variable rows using the exact Child DocType 'Soil Test Variable'
    # We use 'variable_key' and 'default_value' as specified by the master configuration
    variables = frappe.get_all(
        "Soil Test Variable", 
        filters={"parent": test_package_name},
        fields=["variable_key", "default_value"]
    ) or []

    batch_meta["formula_string"] = formula_string
    batch_meta["variables"] = variables

    # 3. Extract Associated Allocations Grid Rows from your child table
    rows = frappe.get_all(
        "SLIS Testing Batch Test",
        filters={"parent": batch_id},
        fields=["name", "lab_code", "client_reference", "raw_reading", "calculated_value", "status"]
    )
    
    return {
        "meta": batch_meta,
        "rows": rows
    }

@frappe.whitelist()
def save_testing_batch_dataset(batch_id, grid_data_json):
    """
    Accepts mass structured matrix rows from frontend UI workspace 
    and directly updates matching records inside 'SLIS Testing Batch Test'
    via atomic database writes, bypassing strict document link validations.
    """
    try:
        parsed_rows = json.loads(grid_data_json)
        
        if not parsed_rows:
            return {"status": "Error", "message": "No row modification data provided."}

        # Update each row directly in the database 
        for client_row in parsed_rows:
            # We use the unique child row database name identifier (e.g., 'row_name' or 'name')
            row_id = client_row.get('name')
            
            if row_id:
                frappe.db.set_value(
                    "SLIS Testing Batch Test", 
                    row_id, 
                    {
                        "raw_reading": frappe.utils.flt(client_row.get('raw_reading')),
                        "calculated_value": frappe.utils.flt(client_row.get('calculated_value')),
                        "status": "Completed"
                    },
                    update_modified=True # Ensures timestamps change correctly
                )

        # Commit the transaction safely to MariaDB
        frappe.db.commit()

        return {
            "status": "Success",
            "message": f"Successfully committed {len(parsed_rows)} laboratory rows to the database."
        }
    except Exception as e:
        frappe.log_error(title="SLIS Bulk Entry Sync Error", message=frappe.get_traceback())
        return {
            "status": "Error",
            "message": str(e)
        }