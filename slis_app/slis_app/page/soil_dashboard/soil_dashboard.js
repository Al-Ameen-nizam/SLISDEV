frappe.pages['soil-dashboard'].on_page_load = function(wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Soil Intake Dashboard',
		single_column: true
	});
}