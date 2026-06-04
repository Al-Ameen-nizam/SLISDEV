import frappe
import json


# ─────────────────────────────────────────────────────────────────────────────
# INTERNAL HELPERS
# ─────────────────────────────────────────────────────────────────────────────

def _resolve_individual_tests(parent_package_name):
    """
    Given a Soil Test Package name (e.g. "Routine Analysis"),
    walk its included_tests → linked_package and return leaf test dicts.
    If the package has no included_tests it is itself a leaf.
    """
    if not parent_package_name:
        return []
    pkg = frappe.get_doc("Soil Test Package", parent_package_name)
    if not pkg.included_tests:
        return [_extract_leaf(pkg)]
    results = []
    for row in pkg.included_tests:
        if not row.linked_package:
            continue
        child_pkg = frappe.get_doc("Soil Test Package", row.linked_package)
        results.append(_extract_leaf(child_pkg))
    return results


def _extract_leaf(pkg):
    """
    Pull formula, variable_table and rating from a leaf Soil Test Package.
    variable_key = the letter used in the formula (A, B, C ...)
    label        = human readable name shown in popup
    """
    variables = []
    for v in (pkg.variable_table or []):
        variables.append({
            "variable_key": v.variable_key   if hasattr(v, "variable_key")  else "",
            "label":        v.label          if hasattr(v, "label")         else "",
            "unit":         v.unit           if hasattr(v, "unit")          else "",
            "default":      v.default_value  if hasattr(v, "default_value") else "",
        })

    rating = []
    for r in (pkg.rating or []):
        rating.append({
            "min":       float(r.min or 0),
            "max":       float(r.max or 0),
            "label_eng": r.label_eng if hasattr(r, "label_eng") else "",
            "label_mal": r.label_mal if hasattr(r, "label_mal") else "",
        })

    return {
        "name":      pkg.name,
        "formula":   pkg.formula     if hasattr(pkg, "formula")     else "",
        "unit":      pkg.target_unit if hasattr(pkg, "target_unit") else "",
        "variables": variables,
        "rating":    rating,
    }


def _get_status_from_rating(rating, value):
    """Return (label_eng, label_mal) for the band that contains value."""
    for band in rating:
        if band["min"] <= value <= band["max"]:
            return band["label_eng"], band["label_mal"]
    if rating:
        last = rating[-1]
        return last["label_eng"], last["label_mal"]
    return "", ""


def _collect_all_individual_tests_for_sample(sample_doc):
    """
    Flatten all individual tests for a sample into an ordered dict.
    sample_doc.tests  = child table fieldname 'tests' (DocType: Test Details)
    each row.test_name = Link to Soil Test Package (parent package)
    """
    all_tests = {}
    for row in (sample_doc.tests or []):
        if not row.test_name:
            continue
        leaf_tests = _resolve_individual_tests(row.test_name)
        for lt in leaf_tests:
            if lt["name"] not in all_tests:
                all_tests[lt["name"]] = lt
    return all_tests


# ─────────────────────────────────────────────────────────────────────────────
# WHITELISTED API
# ─────────────────────────────────────────────────────────────────────────────

@frappe.whitelist()
def get_sample_tests(sample_ids):
    """
    TEST METHOD — takes raw Soil Sample Collection IDs directly.
    Returns rows and all_tests_map for the DataTable.
    No Soil Test Result needed — used to verify DataTable rendering.
    """
    if isinstance(sample_ids, str):
        sample_ids = json.loads(sample_ids)

    rows          = []
    all_tests_map = {}

    for sid in sample_ids:
        sample = frappe.get_doc("Soil Sample Collection", sid)
        individual_tests = _collect_all_individual_tests_for_sample(sample)

        for tname, leaf in individual_tests.items():
            if tname not in all_tests_map:
                all_tests_map[tname] = leaf

        rows.append({
            "sample_id": sid,
            "pkg_tests": list(individual_tests.keys()),
            "result_map": {},
        })

    return {
        "rows":          rows,
        "all_tests_map": all_tests_map,
    }


@frappe.whitelist()
def create_batch(sample_ids):
    """
    Called from the list action button.
    Creates one Soil Test Result per sample (if not already existing).
    Pre-populates results_table rows from the sample's packages.
    Updates Soil Sample Collection status to Under Analysis.
    Returns list of Soil Test Result names.
    """
    if isinstance(sample_ids, str):
        sample_ids = json.loads(sample_ids)

    result_names = []

    for sid in sample_ids:
        sample = frappe.get_doc("Soil Sample Collection", sid)

        # Re-use existing Draft result if any
        existing = frappe.db.get_value(
            "Soil Test Result",
            {"main_sample_id": sid, "docstatus": 0},
            "name"
        )
        if existing:
            result_names.append(existing)
            continue

        # Resolve all individual leaf tests for this sample
        individual_tests = _collect_all_individual_tests_for_sample(sample)

        str_doc = frappe.new_doc("Soil Test Result")
        str_doc.main_sample_id = sid
        str_doc.client_type    = getattr(sample, "client_type", None)

        for test_name, leaf in individual_tests.items():
            str_doc.append("results_table", {
                "test_item": test_name,
                "formula":   leaf["formula"],
                "unit":      leaf["unit"],
            })

        str_doc.insert(ignore_permissions=True)
        result_names.append(str_doc.name)

        frappe.db.set_value(
            "Soil Sample Collection", sid, "status", "Under Analysis"
        )

    frappe.db.commit()
    return result_names


@frappe.whitelist()
def get_batch_data(result_names):
    """
    Returns everything the Custom Page grid needs in one call.
    Expects Soil Test Result doc names.
    """
    if isinstance(result_names, str):
        result_names = json.loads(result_names)

    rows          = []
    all_tests_map = {}

    for rname in result_names:
        str_doc = frappe.get_doc("Soil Test Result", rname)
        sample  = frappe.get_doc("Soil Sample Collection", str_doc.main_sample_id)

        individual_tests = _collect_all_individual_tests_for_sample(sample)

        # Accumulate into global column map (union of all samples' tests)
        for tname, leaf in individual_tests.items():
            if tname not in all_tests_map:
                all_tests_map[tname] = leaf

        # Build result map from already-saved rows
        result_map = {}
        for row in str_doc.results_table:
            result_map[row.test_item] = {
                "final_result":       row.final_result,
                "status":             row.status,
                "status_malayalam":   row.status_malayalam,
                "criteria_reference": row.criteria_reference,
            }

        rows.append({
            "str_name":    rname,
            "sample_id":   str_doc.main_sample_id,
            "client_type": str_doc.client_type,
            "pkg_tests":   list(individual_tests.keys()),
            "result_map":  result_map,
        })

    return {
        "rows":          rows,
        "all_tests_map": all_tests_map,
    }


@frappe.whitelist()
def save_cell(str_name, test_item, final_result):
    """
    Updates one cell's final_result and auto-sets status fields
    from the leaf package's rating table.
    """
    str_doc = frappe.get_doc("Soil Test Result", str_name)

    target_row = None
    for row in str_doc.results_table:
        if row.test_item == test_item:
            target_row = row
            break

    if not target_row:
        frappe.throw(f"Test '{test_item}' not found in {str_name}")

    value = float(final_result)
    target_row.final_result = value

    # Auto-set status from rating table of the leaf Soil Test Package
    try:
        leaf = _extract_leaf(frappe.get_doc("Soil Test Package", test_item))
        if leaf["rating"]:
            eng, mal = _get_status_from_rating(leaf["rating"], value)
            target_row.status             = eng
            target_row.status_malayalam   = mal
            target_row.criteria_reference = test_item
    except Exception:
        pass

    str_doc.save(ignore_permissions=True)
    frappe.db.commit()

    return {
        "status":             target_row.status,
        "status_malayalam":   target_row.status_malayalam,
        "criteria_reference": target_row.criteria_reference,
    }


@frappe.whitelist()
def submit_batch(result_names):
    """
    Submits all Soil Test Result docs and marks samples as Result Ready.
    """
    if isinstance(result_names, str):
        result_names = json.loads(result_names)

    for rname in result_names:
        str_doc = frappe.get_doc("Soil Test Result", rname)
        str_doc.submit()
        frappe.db.set_value(
            "Soil Sample Collection",
            str_doc.main_sample_id,
            "status",
            "Result Ready"
        )

    frappe.db.commit()
    return True