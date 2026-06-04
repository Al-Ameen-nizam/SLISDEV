// slis_app/slis_app/page/slis_bulk_entry/slis_bulk_entry.js

frappe.pages['slis_bulk_entry'].on_page_load = function(wrapper) {
    let page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'SLIS Spreadsheet Entry Desk',
        single_column: true
    });

    let batch_field = page.add_field({
        label: 'Select Batch ID',
        fieldtype: 'Link',
        options: 'SLIS Testing Btach',
        fieldname: 'active_batch',
        change() {
            let val = this.get_value();
            if (val) {
                load_batch_matrix_data(wrapper, val);
            }
        }
    });

    // --- FIXED: Removed 'wrapper' to match function definition signature ---
    let save_btn = page.set_primary_action('Save Grid to ERPNext', function() {
        submit_matrix_to_backend(batch_field.get_value());
    });
}

// Global active schema contexts
let localGridState = [];
let masterFormulaRaw = "raw_reading";
let recipeVariables = [];

function load_batch_matrix_data(wrapper, batch_id) {
    frappe.call({
        method: 'slis_app.slis_app.bulk_entry_api.get_testing_batch_dataset',
        args: { batch_id: batch_id },
        callback: function(r) {
            if (r.message) {
                let master = r.message.meta;
                localGridState = r.message.rows;
                
                // Track equations and variable sets globally
                masterFormulaRaw = master.formula_string || "raw_reading";
                recipeVariables = master.variables || [];

                $("#batch-meta-summary").removeClass("hidden");
                $("#meta-parameter").text(master.test_parmter); 
                $("#meta-ra").text(master.assigned_ra);
                $("#grid-status-badge").text("Synced").removeClass("label-warning").addClass("label-success");

                render_spreadsheet_rows(wrapper);
            }
        }
    });
}

function render_spreadsheet_rows(wrapper) {
    let target = $("#excel-grid-rows-target");
    target.empty();

    if (!localGridState || localGridState.length === 0) {
        target.append('<tr><td colspan="5" class="text-center" style="padding:20px;">No samples allocated inside this batch.</td></tr>');
        return;
    }

    localGridState.forEach((row, index) => {
        let html = `
            <tr data-row-index="${index}">
                <td style="text-align:center; background:#f0f4f7; font-weight:bold; color:#888;">${index + 1}</td>
                <td class="frozen-cell"><input type="text" value="${row.lab_code || ''}" readonly class="frozen-cell" tabindex="-1"/></td>
                <td class="frozen-cell"><input type="text" value="${row.client_reference || ''}" readonly class="frozen-cell" tabindex="-1"/></td>
                <td class="editable-cell"><input type="number" step="any" value="${row.raw_reading || ''}" class="raw-input-field" data-index="${index}" id="raw-field-${index}"/></td>
                <td class="frozen-cell"><input type="text" value="${row.calculated_value || ''}" readonly id="calc-field-${index}" class="frozen-cell" tabindex="-1" style="font-weight:bold; color:#2b7a4a;"/></td>
            </tr>
        `;
        target.append(html);
    });

    bind_excel_keyboard_and_math_events();
}

function bind_excel_keyboard_and_math_events() {
    $(".raw-input-field").on('input', function() {
        let idx = $(this).data('index');
        let current_input = flt($(this).val());
        
        let computed = 0.0;
        
        try {
            // Clone our core algebraic formula string (e.g., "R*V/Wt" or "((BV - TV) * 10...")
            let formulaStringToEvaluate = masterFormulaRaw;

            // Loop through variable lists and substitute string matches cleanly
            recipeVariables.forEach(v => {
                let key = v.variable_key;
                let fallbackVal = flt(v.default_value);

                // --- FIXED: Added 'Tv' (case-sensitive mapping for Organic Carbon layout) ---
                let isInputField = (key === 'TV' || key === 'Tv' || key === 'R' || key === 'raw_reading');
                let finalTokenValue = isInputField ? current_input : fallbackVal;

                // Create global regex token replacement rule boundaries
                let regexPattern = new RegExp('\\b' + key + '\\b', 'g');
                formulaStringToEvaluate = formulaStringToEvaluate.replace(regexPattern, finalTokenValue);
            });

            // Clean fallback: if no mapping variables were declared, map the value directly
            if (formulaStringToEvaluate === masterFormulaRaw) {
                computed = current_input;
            } else {
                computed = eval(formulaStringToEvaluate);
            }
        } catch(err) {
            console.error("Math syntax engine exception context: ", err);
            computed = current_input; // Safe structural fallback
        }
        
        localGridState[idx].raw_reading = current_input;
        localGridState[idx].calculated_value = isNaN(computed) || !isFinite(computed) ? "0.000" : computed.toFixed(3);
        $(`#calc-field-${idx}`).val(localGridState[idx].calculated_value);
        
        $("#grid-status-badge").text("Unsaved Changes").removeClass("label-success").addClass("label-warning");
    });

    $(".raw-input-field").on('keydown', function(e) {
        let current_idx = parseInt($(this).data('index'));
        let target_id = null;

        if (e.key === "Enter" || e.key === "ArrowDown") {
            target_id = `#raw-field-${current_idx + 1}`;
            e.preventDefault();
        } else if (e.key === "ArrowUp") {
            target_id = `#raw-field-${current_idx - 1}`;
            e.preventDefault();
        }

        if (target_id && $(target_id).length) {
            $(target_id).focus().select();
        }
    });
}

function submit_matrix_to_backend(batch_id) {
    if (!batch_id) {
        frappe.msgprint("Please select a valid Batch code sequence before attempting execution.");
        return;
    }

    frappe.call({
        method: 'slis_app.slis_app.bulk_entry_api.save_testing_batch_dataset',
        args: {
            batch_id: batch_id,
            grid_data_json: JSON.stringify(localGridState)
        },
        freeze: true,
        freeze_message: "Processing entries directly into your SLIS registers...",
        callback: function(r) {
            if (r.message && r.message.status === "Success") {
                frappe.show_alert({message: "Spreadsheet committed successfully!", color: "green"});
                $("#grid-status-badge").text("Synced").removeClass("label-warning").addClass("label-success");
            }
        }
    });
}