# # import frappe
# # from frappe.model.document import Document
# # from frappe.model.naming import make_autoname


# # class SoilTestResult(Document):
# #     def autoname(self):
# #         # 1. Administrator Bypass
# #         if frappe.session.user == "Administrator":
# #             self.name = make_autoname("ADM-STR-.#####")
# #             return

# #         # 2. Fetch Lab Name from Employee record
# #         user_full_lab_name = frappe.db.get_value("Employee", {"user_id": frappe.session.user}, "custom_lab_name")
        
# #         if not user_full_lab_name:
# #             frappe.throw(f"User {frappe.session.user} is not linked to an Employee record with a Lab assigned.")
        
# #         # 3. Lab Abbreviation Mapping
# #         lab_abbreviation_map = {
# #             "Hi-Tech Soil Analytical Lab WYD": "WYD",
# #             "Regional Soil Analytical Laboratory Alappuzha": "ALP",
# #             "Regional Soil Analytical Laboratory Kozhikode": "KZK",
# #             "Regional Soil Analytical Laboratory Thrissur": "TSR",
# #             "Soil and Plant Health Clinic, Kasaragod": "KSD",
# #             "Soil and Plant Health Clinic, Pathanamthitta": "PTA",
# #             "Central Soil Analytical Lab, Parottukonam": "TVM"
# #         }

# #         lab_code = lab_abbreviation_map.get(user_full_lab_name)
# #         if not lab_code:
# #             frappe.throw(f"Naming prefix not found for lab: {user_full_lab_name}")

# #         # 4. Generate Final Name (STR for Soil Test Result)
# #         # Format: STR-ALP-00001
# #         self.name = make_autoname(f"STR-{lab_code}-.#####")

# import frappe
# import json
# from frappe.model.document import Document
# from frappe.model.naming import make_autoname

# class SoilTestResult(Document):
#     def autoname(self):
#         # 1. Administrator Bypass
#         if frappe.session.user == "Administrator":
#             self.name = make_autoname("ADM-STR-.#####")
#             return

#         # 2. Define Mappings
#         lab_map = {
#             "Hi-Tech Soil Analytical Lab WYD": "WYD",
#             "Regional Soil Analytical Laboratory Alappuzha": "ALP",
#             "Regional Soil Analytical Laboratory Kozhikode": "KZK",
#             "Regional Soil Analytical Laboratory Thrissur": "TSR",
#             "Soil and Plant Health Clinic, Kasaragod": "KSD",
#             "Soil and Plant Health Clinic, Pathanamthitta": "PTA",
#             "Central Soil Analytical Lab, Parottukonam": "TVM"
#         }

#         district_map = {
#             "Trivandrum": "TVC", 
#             "Kollam": "QLN", 
#             "Pathanamthitta": "PTA",
#             "Alappuzha": "ALP", 
#             "Kottayam": "KTM", 
#             "Idukki": "IDU",
#             "Ernakulam": "ERS", 
#             "Thrissur": "TSR", 
#             "Palakkad": "PGT", 
#             "Malappuram": "MLP",
#             "Kozhikode": "KZK",
#             "Wayanad": "WAY",
#             "Kannur": "CAN", 
#             "Kasaragod": "KGQ"
#         }

#         # 3. Fetch Employee Data
#         employee = frappe.db.get_value(
#             "Employee", 
#             {"user_id": frappe.session.user}, 
#             ["custom_lab_name", "custom_district_office_name"], 
#             as_dict=True
#         )
        
#         if not employee:
#             frappe.throw(f"User {frappe.session.user} is not linked to an Employee record.")

#         # 4. Determine Lab/District Code
#         lab_code = None
        
#         # Check Lab Name first
#         if employee.custom_lab_name:
#             lab_code = lab_map.get(employee.custom_lab_name)
        
#         # Fallback to District Office
#         if not lab_code and employee.custom_district_office_name:
#             lab_code = district_map.get(employee.custom_district_office_name)

#         # 5. Validation Check
#         if not lab_code:
#             frappe.throw("Neither a valid Lab nor a District Office was found for your Employee record to generate an ID.")

#         # 6. Generate Final Name (STR for Soil Test Result)
#         # Format: STR-TVC-00001
#         self.name = make_autoname(f"STR-{lab_code}-.#####")


#     def validate(self):
#     # DEBUG
#     # frappe.msgprint("Validate is running")
#         frappe.throw("VALIDATE TRIGGERED")

#         self.populate_report_data()


#     def populate_report_data(self):

#         # DEBUG
#         # frappe.msgprint(f"Rows in test_sample_data: {len(self.test_sample_data or [])}")

#         # Clear existing rows
#         self.set("report_data", [])

#         for sample in self.test_sample_data or []:

#             # DEBUG
#             # frappe.msgprint(f"Processing Lab Code: {sample.lab_code}")

#             if not sample.values_json:
#                 # DEBUG
#                 # frappe.msgprint("values_json is empty")
#                 continue

#             # DEBUG
#             # frappe.msgprint(f"Raw JSON: {sample.values_json}")

#             try:
#                 values = json.loads(sample.values_json)

#                 # DEBUG
#                 frappe.msgprint(f"Parsed JSON:<br>{values}")

#             except Exception as e:

#                 # DEBUG
#                 # frappe.msgprint(
#                 #     f"JSON Parse Failed:<br>{sample.values_json}<br><br>{str(e)}"
#                 # )

#                 continue

#             for test_name, result in values.items():

#                 # DEBUG
#                 # frappe.msgprint(
#                 #     f"Test Name: {test_name}<br>Result: {result}"
#                 # )

#                 try:

#                     package = frappe.get_doc(
#                         "Soil Test Package",
#                         test_name
#                     )

#                     # DEBUG
#                     # frappe.msgprint(
#                     #     f"Package Found: {package.name}"
#                     # )

#                 except Exception as e:

#                     # DEBUG
#                     frappe.msgprint(
#                         f"Package NOT Found:<br>{test_name}<br><br>{str(e)}"
#                     )

#                     continue

#                 status = ""
#                 status_malayalam = ""
#                 criteria = ""

#                 try:
#                     numeric_result = float(result)

#                     # DEBUG
#                     # frappe.msgprint(
#                     #     f"Numeric Result: {numeric_result}"
#                     # )

#                 except Exception:

#                     numeric_result = None

#                     # DEBUG
#                     # frappe.msgprint(
#                     #     f"Result is not numeric: {result}"
#                     # )

#                 if numeric_result is not None:

#                     for rating in package.rating:

#                         try:

#                             min_val = float(rating.min or 0)
#                             max_val = float(rating.max or 0)

#                             # DEBUG
#                             # frappe.msgprint(
#                             #     f"""
#                             #     Checking Rating
#                             #
#                             #     Min: {min_val}
#                             #     Max: {max_val}
#                             #     Result: {numeric_result}
#                             #     """
#                             # )

#                             if min_val <= numeric_result <= max_val:

#                                 status = rating.label_eng or ""
#                                 status_malayalam = rating.label_mal or ""

#                                 criteria = (
#                                     f"{rating.min} - {rating.max}"
#                                 )

#                                 # DEBUG
#                                 # frappe.msgprint(
#                                 #     f"""
#                                 #     MATCH FOUND
#                                 #
#                                 #     Status: {status}
#                                 #     Malayalam: {status_malayalam}
#                                 #     Criteria: {criteria}
#                                 #     """
#                                 # )

#                                 break

#                         except Exception as e:

#                             # DEBUG
#                             # frappe.msgprint(
#                             #     f"Rating Error: {str(e)}"
#                             # )

#                             pass

#                 self.append(
#                     "report_data",
#                     {
#                         "test_item": test_name,
#                         "unit": package.target_unit or "",
#                         "final_result": result,
#                         "status": status,
#                         "status_malayalam": status_malayalam,
#                         "criteria_reference": criteria,
#                     },
#                 )

#                 # DEBUG
#                 # frappe.msgprint(
#                 #     f"""
#                 #     Added Row
#                 #
#                 #     Test Item: {test_name}
#                 #     Result: {result}
#                 #     Unit: {package.target_unit}
#                 #     Status: {status}
#                 #     """
#                 # )

#         # DEBUG
#         # frappe.msgprint(
#         #     f"Total Report Rows Created: {len(self.report_data or [])}"
#         # )


import frappe
import json
from frappe.model.document import Document
from frappe.model.naming import make_autoname


class SoilTestResult(Document):
    def autoname(self):
        if frappe.session.user == "Administrator":
            self.name = make_autoname("ADM-STR-.#####")
            return

        lab_map = {
            "Hi-Tech Soil Analytical Lab WYD": "WYD",
            "Regional Soil Analytical Laboratory Alappuzha": "ALP",
            "Regional Soil Analytical Laboratory Kozhikode": "KZK",
            "Regional Soil Analytical Laboratory Thrissur": "TSR",
            "Soil and Plant Health Clinic, Kasaragod": "KSD",
            "Soil and Plant Health Clinic, Pathanamthitta": "PTA",
            "Central Soil Analytical Lab, Parottukonam": "TVM"
        }

        district_map = {
            "Trivandrum": "TVC",
            "Kollam": "QLN",
            "Pathanamthitta": "PTA",
            "Alappuzha": "ALP",
            "Kottayam": "KTM",
            "Idukki": "IDU",
            "Ernakulam": "ERS",
            "Thrissur": "TSR",
            "Palakkad": "PGT",
            "Malappuram": "MLP",
            "Kozhikode": "KZK",
            "Wayanad": "WAY",
            "Kannur": "CAN",
            "Kasaragod": "KGQ"
        }

        employee = frappe.db.get_value(
            "Employee",
            {"user_id": frappe.session.user},
            ["custom_lab_name", "custom_district_office_name"],
            as_dict=True
        )

        if not employee:
            frappe.throw(f"User {frappe.session.user} is not linked to an Employee record.")

        lab_code = None
        if employee.custom_lab_name:
            lab_code = lab_map.get(employee.custom_lab_name)
        if not lab_code and employee.custom_district_office_name:
            lab_code = district_map.get(employee.custom_district_office_name)

        if not lab_code:
            frappe.throw("No valid Lab or District Office found for your Employee record.")

        self.name = make_autoname(f"STR-{lab_code}-.#####")


    # def before_print(self, settings=None):
    #     client_type = self.client_type or ""
    #     format_map = {
    #         "Farmer": "PoP Recommendation",
    #         "Consultancy": "Soil Test Report - Consultancy",
    #         "Department": "Soil Test Report - Department",
    #     }
    #     self.print_format = format_map.get(client_type, "PoP Recommendation")

    def get_parsed_samples(self):
        result = []
        for sample in self.test_sample_data or []:
            if sample.values_json:
                try:
                    values = json.loads(sample.values_json)
                    result.append(values)
                except Exception:
                    pass
        return result
 


    def get_consultancy_table(self):
        headers = []
        rows = []

        for sample in self.test_sample_data or []:
            if not sample.values_json:
                continue

            try:
                results = json.loads(sample.values_json)
            except Exception:
                continue

            if not headers:
                headers = list(results.keys())

            rows.append({
                "lab_code": sample.lab_code or "",
                "sample_code": sample.sample_id or "",
                "results": results
            })

        return {
            "headers": headers,
            "rows": rows
        }