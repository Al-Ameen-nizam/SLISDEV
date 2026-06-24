# import frappe
# import json
# import re
# from frappe.model.document import Document


# class BulkResultEntry(Document):
#     pass


# # =========================================================
# # EXPAND PACKAGE TESTS
# # =========================================================

# def expand_tests(test_list):

#     expanded = []

#     for test in (test_list or []):

#         test = (test or "").strip()

#         if not test:
#             continue

#         # -------------------------------------------------
#         # PACKAGE
#         # -------------------------------------------------

#         if frappe.db.exists(
#             "Soil Test Package",
#             test
#         ):

#             pkg = frappe.get_doc(
#                 "Soil Test Package",
#                 test
#             )

#             if (
#                 pkg.included_tests
#                 and len(pkg.included_tests) > 0
#             ):

#                 for row in pkg.included_tests:

#                     linked_test = (
#                         row.linked_package
#                         or ""
#                     ).strip()

#                     if (
#                         linked_test
#                         and linked_test not in expanded
#                     ):

#                         expanded.append(
#                             linked_test
#                         )

#             else:

#                 if test not in expanded:

#                     expanded.append(test)

#         # -------------------------------------------------
#         # NORMAL TEST
#         # -------------------------------------------------

#         else:

#             if test not in expanded:

#                 expanded.append(test)

#     return expanded


# # =========================================================
# # GET TEST DETAILS
# # =========================================================

# @frappe.whitelist()
# def get_test_details(test):

#     if not frappe.db.exists(
#         "Soil Test Package",
#         test
#     ):
#         return {}

#     doc = frappe.get_doc(
#         "Soil Test Package",
#         test
#     )

#     variables = []

#     for row in (doc.variable_table or []):

#         variable_key = ""

#         if hasattr(row, "variable_key"):

#             variable_key = row.variable_key

#         elif hasattr(row, "variable_code"):

#             variable_key = row.variable_code

#         elif hasattr(row, "key"):

#             variable_key = row.key

#         variables.append({

#             "label":
#                 row.label,

#             "variable_key":
#                 variable_key,

#             "default_value":
#                 row.default_value or 0
#         })

#     return {

#         "formula":
#             doc.formula or "",

#         "variables":
#             variables
#     }


# # =========================================================
# # CALCULATE FORMULA
# # =========================================================

# @frappe.whitelist()
# def calculate_formula(
#     formula,
#     values
# ):

#     if isinstance(values, str):

#         values = json.loads(values)

#     expression = formula or ""

#     try:

#         sorted_keys = sorted(
#             values.keys(),
#             key=len,
#             reverse=True
#         )

#         for key in sorted_keys:

#             expression = re.sub(

#                 rf"\b{re.escape(str(key))}\b",

#                 str(float(values[key] or 0)),

#                 expression
#             )

#         result = eval(

#             expression,

#             {"__builtins__": {}},

#             {}
#         )

#         return round(

#             float(result),

#             3
#         )

#     except Exception as e:

#         frappe.throw(

#             f"Calculation Error: {str(e)}"
#         )


# # =========================================================
# # GET SAMPLES
# # =========================================================

# @frappe.whitelist()
# def get_samples(tests=None):

#     if isinstance(tests, str):

#         tests = json.loads(tests)

#     tests = tests or []

#     expanded_selected_tests = expand_tests(
#         tests
#     )

#     user = frappe.session.user

#     assigned_docs = frappe.get_all(

#         "ToDo",

#         filters={

#             "allocated_to":
#                 user,

#             "reference_type":
#                 "Soil Sample Collection",

#             "status":
#                 ["!=", "Cancelled"]
#         },

#         fields=[
#             "reference_name"
#         ]
#     )

#     assigned_names = list(set([

#         d.reference_name

#         for d in assigned_docs

#         if d.reference_name

#     ]))

#     if not assigned_names:

#         return []

#     final_samples = []

#     # =====================================================
#     # LOOP ASSIGNED DOCS
#     # =====================================================

#     for docname in assigned_names:

#         if not frappe.db.exists(

#             "Soil Sample Collection",

#             docname
#         ):

#             continue

#         doc = frappe.get_doc(

#             "Soil Sample Collection",

#             docname
#         )

#         # =================================================
#         # STATUS FILTER
#         # =================================================

#         if doc.status != "With Research Assistant":

#             continue

#         # =================================================
#         # SKIP MASTER SAMPLE
#         # =================================================

#         if (

#             doc.client_type != "Farmer"

#             and doc.is_master_sample

#             and not doc.is_generated_sample

#         ):

#             continue

#         available_tests = []

#         # =================================================
#         # SCHEME
#         # =================================================

#         if (

#             doc.type_of_collection == "Scheme"

#             and doc.name_of_type

#         ):

#             if frappe.db.exists(

#                 "Department Programs Names",

#                 doc.name_of_type
#             ):

#                 scheme_doc = frappe.get_doc(

#                     "Department Programs Names",

#                     doc.name_of_type
#                 )

#                 scheme_tests = []

#                 for tr in (

#                     scheme_doc.test_list or []

#                 ):

#                     test_name = (

#                         tr.test_item or ""

#                     ).strip()

#                     if test_name:

#                         scheme_tests.append(
#                             test_name
#                         )

#                 available_tests.extend(

#                     expand_tests(
#                         scheme_tests
#                     )
#                 )

#         # =================================================
#         # DIRECT TESTS
#         # =================================================

#         else:

#             direct_tests = []

#             for tr in (doc.tests or []):

#                 test_name = (

#                     tr.test_name or ""

#                 ).strip()

#                 if test_name:

#                     direct_tests.append(
#                         test_name
#                     )

#             available_tests.extend(

#                 expand_tests(
#                     direct_tests
#                 )
#             )

#         # =================================================
#         # REMOVE DUPLICATES
#         # =================================================

#         available_tests = list(
#             set(available_tests)
#         )

#         if not available_tests:

#             continue

#         # =================================================
#         # MATCH TESTS
#         # =================================================

#         matched_tests = []

#         for test in expanded_selected_tests:

#             if test.strip().lower() in [

#                 t.strip().lower()

#                 for t in available_tests

#             ]:

#                 matched_tests.append(test)

#         if not matched_tests:

#             continue

#         # =================================================
#         # SAMPLE LABEL
#         # =================================================

#         sample_label = (

#             doc.reference_sample_id

#             or doc.sample_id

#             or doc.name
#         )

#         final_samples.append({

#             # DISPLAY LABEL
#             "sample":
#                 sample_label,

#             # ACTUAL DOCNAME
#             "sample_doc":
#                 doc.name,

#             "tests":
#                 matched_tests
#         })

#     return final_samples

import frappe
import json
from frappe.model.document import Document


class BulkResultEntry(Document):

    def on_update(self):

        soil_results = frappe.get_all(
            "Soil Test Result",
            fields=["name"]
        )

        for soil_result in soil_results:

            doc = frappe.get_doc(
                "Soil Test Result",
                soil_result.name
            )

            updated = False

            for test_row in doc.test_sample_data:

                for bulk_row in self.sample_data:

                    if (
                        test_row.sample_id
                        == bulk_row.sample_id
                    ):

                        try:

                            bulk_data = json.loads(
                                bulk_row.values_json or "{}"
                            )

                            final_data = {}

                            for test_name, test_value in bulk_data.items():

                                if isinstance(
                                    test_value,
                                    dict
                                ):

                                    final_data[test_name] = (
                                        test_value.get(
                                            "result",
                                            0
                                        )
                                    )

                                else:

                                    final_data[test_name] = (
                                        test_value
                                    )

                            test_row.values_json = json.dumps(
                                final_data
                            )

                            updated = True

                        except Exception:

                            test_row.values_json = (
                                bulk_row.values_json
                            )

                            updated = True

            if updated:

                doc.save(
                    ignore_permissions=True
                )