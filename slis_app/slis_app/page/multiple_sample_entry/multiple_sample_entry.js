// frappe.pages['multiple-sample-entry'].on_page_load = function(wrapper) {
//     frappe.ui.make_app_page({
//         parent: wrapper,
//         title: 'Multiple Sample Entry',
//         single_column: true,
//     });

//     const page = wrapper.page;

//     let rawResults = new URLSearchParams(window.location.search).get('results');
//     if (!rawResults) {
//         const parts = window.location.href.split('?');
//         if (parts.length > 1) rawResults = new URLSearchParams(parts[1]).get('results');
//     }

//     if (!rawResults) {
//         page.main.html('<p style="padding:40px">No samples. Select from list and click Move to Multiple Sample Entry.</p>');
//         return;
//     }

//     let sample_ids;
//     try {
//         sample_ids = JSON.parse(decodeURIComponent(rawResults));
//     } catch(e) {
//         page.main.html('<p style="padding:40px;color:red">Invalid URL params.</p>');
//         return;
//     }

//     window._mse = { sample_ids, all_tests_map: {}, rows: [], page };

//     page.main.html('<p style="padding:40px;color:var(--text-muted)">Loading...</p>');

//     frappe.call({
//         method: 'slis_app.slis_app.api.get_sample_tests',
//         args: { sample_ids: JSON.stringify(sample_ids) },
//         callback: function(r) {
//             if (!r.message) {
//                 page.main.html('<p style="padding:40px;color:red">Failed to load. Check console.</p>');
//                 return;
//             }
//             const { rows, all_tests_map } = r.message;
//             window._mse.all_tests_map = all_tests_map;
//             window._mse.rows = rows;

//             if (!rows.length) {
//                 page.main.html('<p style="padding:40px">No test data found for these samples.</p>');
//                 return;
//             }

//             render_datatable(page, rows, all_tests_map);
//         }
//     });
// };

// function render_datatable(page, rows, all_tests_map) {
//     const all_tests = Object.keys(all_tests_map);

//     const columns = [
//         { name: 'Sample ID', id: 'sample_id', width: 180, editable: false }
//     ];

//     all_tests.forEach(test => {
//         const unit = (all_tests_map[test].unit || '').trim();
//         columns.push({
//             name: unit ? test + ' (' + unit + ')' : test,
//             id: test,
//             width: 110,
//             editable: false,
//         });
//     });

//     const data = rows.map(row => {
//         const cells = [row.sample_id];
//         all_tests.forEach(test => {
//             cells.push(row.pkg_tests.includes(test) ? '' : 'N/A');
//         });
//         return cells;
//     });

//     page.main.html('<div style="padding:16px 0"><div id="mse-datatable"></div></div>');

//     const dt = new frappe.DataTable('#mse-datatable', {
//         columns: columns,
//         data: data,
//         layout: 'fluid',
//         serialNoColumn: false,
//         checkboxColumn: false,
//         inlineFilters: false,
//         editing: false,
//     });

//     window._mse.datatable = dt;
//     console.log('DataTable OK. Cols:', columns.map(c => c.name), 'Rows:', rows.length);
// }

frappe.pages['multiple-sample-entry'].on_page_load = function(wrapper) {
    frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Multiple Sample Entry',
        single_column: true,
    });

    const page = wrapper.page;

    let rawResults = new URLSearchParams(window.location.search).get('results');
    if (!rawResults) {
        const parts = window.location.href.split('?');
        if (parts.length > 1) rawResults = new URLSearchParams(parts[1]).get('results');
    }

    if (!rawResults) {
        page.main.html('<p style="padding:40px">No samples. Select from list and click Move to Multiple Sample Entry.</p>');
        return;
    }

    let sample_ids;
    try {
        sample_ids = JSON.parse(decodeURIComponent(rawResults));
    } catch(e) {
        page.main.html('<p style="padding:40px;color:red">Invalid URL params.</p>');
        return;
    }

    window._mse = { sample_ids, all_tests_map: {}, rows: [], page };

    page.main.html('<p style="padding:40px;color:var(--text-muted)">Loading...</p>');

    frappe.call({
        method: 'slis_app.slis_app.api.get_sample_tests',
        args: { sample_ids: JSON.stringify(sample_ids) },
        callback: function(r) {
            if (!r.message) {
                page.main.html('<p style="padding:40px;color:red">Failed to load. Check console.</p>');
                return;
            }
            const { rows, all_tests_map } = r.message;
            window._mse.all_tests_map = all_tests_map;
            window._mse.rows = rows;

            if (!rows.length) {
                page.main.html('<p style="padding:40px">No test data found for these samples.</p>');
                return;
            }

            render_datatable(page, rows, all_tests_map);
        }
    });
};


// =============================================================================
// RENDER DATATABLE
// =============================================================================

function render_datatable(page, rows, all_tests_map) {
    const all_tests = Object.keys(all_tests_map);

    // ── Columns ───────────────────────────────────────────────────────────
    const columns = [
        { name: 'Sample ID', id: 'sample_id', width: 180, editable: false }
    ];
    all_tests.forEach(test => {
        const unit = (all_tests_map[test].unit || '').trim();
        columns.push({
            name: unit ? test + ' (' + unit + ')' : test,
            id: test,
            width: 120,
            editable: false,
        });
    });

    // ── Data ──────────────────────────────────────────────────────────────
    const data = rows.map(row => {
        const cells = [row.sample_id];
        all_tests.forEach(test => {
            // N/A for tests not in package, empty string for active cells
            cells.push(row.pkg_tests.includes(test) ? '' : 'N/A');
        });
        return cells;
    });

    // ── Container ─────────────────────────────────────────────────────────
    page.main.html(`
        <div style="padding:16px 0">
            <div id="mse-datatable"></div>
        </div>
        <style>
            /* Active empty cell — show dash and pointer */
            .dt-cell--col-0 { font-weight: 500; }

            .mse-active-cell {
                cursor: pointer;
                color: var(--text-extra-muted, #bbb);
            }
            .mse-active-cell:hover {
                background: var(--blue-highlight-color, #e8f4ff) !important;
                color: var(--primary, #4c85e8) !important;
            }
            .mse-saved-cell {
                font-weight: 600;
                color: var(--green-600, #28a745);
                cursor: pointer;
            }
            .mse-na-cell {
                color: var(--text-extra-muted, #bbb);
                font-style: italic;
                font-size: 12px;
                cursor: not-allowed;
            }
        </style>
    `);

    // ── Render DataTable ──────────────────────────────────────────────────
    const dt = new frappe.DataTable('#mse-datatable', {
        columns: columns,
        data: data,
        layout: 'fluid',
        serialNoColumn: false,
        checkboxColumn: false,
        inlineFilters: false,
        editing: false,
    });

    window._mse.datatable = dt;

    // ── Style cells after render ──────────────────────────────────────────
    style_cells(rows, all_tests);

    // ── Attach click handler on the datatable wrapper ─────────────────────
    // We listen on the wrapper and figure out which row+col was clicked
    const dtWrapper = document.querySelector('#mse-datatable');
    dtWrapper.addEventListener('click', function(e) {
        const cellEl = e.target.closest('.dt-cell');
        if (!cellEl) return;

        // Get col and row index from DataTable's data attributes
        const colIndex = parseInt(cellEl.getAttribute('data-col-index'));
        const rowIndex = parseInt(cellEl.getAttribute('data-row-index'));

        // col 0 = Sample ID — skip
        if (isNaN(colIndex) || isNaN(rowIndex) || colIndex === 0) return;

        const test_name = all_tests[colIndex - 1]; // -1 because col 0 is Sample ID
        const row_data  = window._mse.rows[rowIndex];

        if (!row_data) return;

        // Skip N/A cells
        if (!row_data.pkg_tests.includes(test_name)) return;

        // Open popup
        open_popup(row_data.sample_id, test_name, rowIndex, colIndex);
    });

    console.log('DataTable OK. Cols:', columns.map(c => c.name), 'Rows:', rows.length);
}


// =============================================================================
// STYLE CELLS — run after DataTable renders
// =============================================================================

function style_cells(rows, all_tests) {
    // Give each cell the right class based on its state
    setTimeout(function() {
        const cellEls = document.querySelectorAll('.dt-cell');
        cellEls.forEach(function(cellEl) {
            const colIndex = parseInt(cellEl.getAttribute('data-col-index'));
            const rowIndex = parseInt(cellEl.getAttribute('data-row-index'));

            if (isNaN(colIndex) || isNaN(rowIndex) || colIndex === 0) return;

            const test_name = all_tests[colIndex - 1];
            const row_data  = window._mse.rows[rowIndex];
            if (!row_data) return;

            const contentEl = cellEl.querySelector('.dt-cell__content');
            if (!contentEl) return;

            if (!row_data.pkg_tests.includes(test_name)) {
                // N/A cell
                contentEl.innerHTML = '<span class="mse-na-cell">N/A</span>';
            } else {
                const saved = (row_data.result_map || {})[test_name] || {};
                const has_val = saved.final_result !== null &&
                                saved.final_result !== undefined &&
                                saved.final_result !== '';
                if (has_val) {
                    contentEl.innerHTML = `<span class="mse-saved-cell">
                        ${parseFloat(saved.final_result).toFixed(3)}</span>`;
                } else {
                    contentEl.innerHTML = '<span class="mse-active-cell">— click to enter —</span>';
                }
            }
        });
    }, 300); // wait for DataTable to finish rendering
}


// =============================================================================
// POPUP — opens when analyst clicks an active cell
// =============================================================================

function open_popup(sample_id, test_name, rowIndex, colIndex) {
    const meta      = window._mse.all_tests_map[test_name];
    const variables = meta.variables || [];

    // Build one Float field per variable (A, B, C ...)
    const var_fields = variables.map((v, idx) => ({
        fieldname:   'var_' + idx,
        fieldtype:   'Float',
        label:       (v.variable_key ? v.variable_key + ' — ' : '') +
                     (v.label || '') +
                     (v.unit  ? ' (' + v.unit + ')' : ''),
        default:     v.default || '',
    }));

    // Formula display + result field
    const all_fields = [
        {
            fieldtype: 'HTML',
            fieldname: 'formula_display',
            options: `
                <div style="background:var(--control-bg,#f4f5f6);
                    border-radius:6px;padding:10px 14px;margin-bottom:4px">
                    <div style="font-size:11px;color:var(--text-muted);
                        text-transform:uppercase;letter-spacing:.04em;
                        margin-bottom:4px">Formula</div>
                    <code style="font-size:14px;font-weight:500">
                        ${frappe.utils.escape_html(test_name)} =
                        ${frappe.utils.escape_html(meta.formula || '—')}
                    </code>
                </div>`,
        },
        ...var_fields,
        {
            fieldname: 'computed_result',
            fieldtype: 'Float',
            label:     'Result' + (meta.unit ? ' (' + meta.unit + ')' : ''),
            read_only: 1,
            bold:      1,
        },
    ];

    const dialog = new frappe.ui.Dialog({
        title:               'Enter result — ' + test_name,
        fields:              all_fields,
        primary_action_label: 'Save',
        primary_action: function() {
            const result = dialog.get_value('computed_result');
            if (result === null || result === '' || result === undefined) {
                frappe.msgprint('Please fill in all fields to compute a result.');
                return;
            }

            // Save to window._mse.rows result_map
            if (!window._mse.rows[rowIndex].result_map) {
                window._mse.rows[rowIndex].result_map = {};
            }
            window._mse.rows[rowIndex].result_map[test_name] = {
                final_result: result
            };

            // Update the cell in the DataTable DOM
            update_cell(rowIndex, colIndex, result);

            dialog.hide();

            frappe.show_alert({
                message: test_name + ' saved: ' + parseFloat(result).toFixed(3),
                indicator: 'green'
            }, 3);
        },
    });

    dialog.show();

    // Attach live recalculation to each variable field
    setTimeout(function() {
        variables.forEach(function(v, idx) {
            const field = dialog.get_field('var_' + idx);
            if (field && field.$input) {
                // Set default value
                if (v.default) {
                    field.set_value(parseFloat(v.default) || '');
                }
                field.$input.on('input change', function() {
                    recalc(dialog, meta.formula, variables);
                });
            }
        });
        // Run once on open in case defaults are already set
        recalc(dialog, meta.formula, variables);
    }, 200);
}


// =============================================================================
// LIVE FORMULA RECALCULATION
// =============================================================================

function recalc(dialog, formula, variables) {
    if (!formula) return;

    let expr       = formula;
    let all_filled = true;

    variables.forEach(function(v, idx) {
        const val = dialog.get_value('var_' + idx);
        if (val === null || val === '' || val === undefined) {
            all_filled = false;
        } else {
            // Replace variable_key (A, B, C) in formula with its value
            const key = v.variable_key || v.label;
            const re  = new RegExp('\\b' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'g');
            expr = expr.replace(re, val);
        }
    });

    if (!all_filled) {
        dialog.set_value('computed_result', '');
        return;
    }

    try {
        // Formula only has numbers + basic operators — safe to eval
        const result = eval(expr); // eslint-disable-line no-eval
        if (isFinite(result)) {
            dialog.set_value('computed_result', parseFloat(result.toFixed(6)));
        } else {
            dialog.set_value('computed_result', '');
        }
    } catch(e) {
        dialog.set_value('computed_result', '');
    }
}


// =============================================================================
// UPDATE CELL IN DOM AFTER SAVE
// =============================================================================

function update_cell(rowIndex, colIndex, value) {
    const cellEl = document.querySelector(
        `.dt-cell[data-row-index="${rowIndex}"][data-col-index="${colIndex}"]`
    );
    if (!cellEl) return;

    const contentEl = cellEl.querySelector('.dt-cell__content');
    if (!contentEl) return;

    contentEl.innerHTML = `<span class="mse-saved-cell">
        ${parseFloat(value).toFixed(3)}</span>`;
}