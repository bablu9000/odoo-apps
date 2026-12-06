import test from "node:test";
import assert from "node:assert/strict";
import {
    buildColumnSearchDomain,
    formatUtcDatetime,
    getColumnSearchType,
    parseNumericQuery,
} from "../src/views/list/column_search_utils.js";

test("getColumnSearchType classifies Odoo field and column types accurately", () => {
    assert.equal(getColumnSearchType({ type: "char", searchable: true }), "text");
    assert.equal(getColumnSearchType({ type: "many2one", searchable: true }), "text");
    assert.equal(getColumnSearchType({ type: "selection", searchable: true }), "selection");
    assert.equal(getColumnSearchType({ type: "boolean", searchable: true }), "boolean");
    assert.equal(getColumnSearchType({ type: "integer", searchable: true }), "numeric");
    assert.equal(getColumnSearchType({ type: "monetary", searchable: true }), "numeric");
    assert.equal(getColumnSearchType({ type: "date", searchable: true }), "date");
    assert.equal(getColumnSearchType({ type: "datetime", searchable: true }), "datetime");

    assert.equal(getColumnSearchType({ type: "char", searchable: false }), null);
    assert.equal(getColumnSearchType({ type: "binary", searchable: true }), null);
    assert.equal(getColumnSearchType({ type: "json", searchable: true }), null);
    assert.equal(
        getColumnSearchType({ type: "integer", searchable: true }, { type: "field", widget: "handle" }),
        null
    );
    assert.equal(
        getColumnSearchType({ type: "char", searchable: true }, { type: "button_group" }),
        null
    );
});

test("parseNumericQuery parses exact, operator, and range queries", () => {
    assert.deepEqual(parseNumericQuery("42", true), {
        valid: true,
        operators: [["=", 42]],
        label: "42",
    });
    assert.deepEqual(parseNumericQuery(">= 12.5", false), {
        valid: true,
        operators: [[">=", 12.5]],
        label: ">= 12.5",
    });
    assert.deepEqual(parseNumericQuery("10..20", true), {
        valid: true,
        operators: [
            [">=", 10],
            ["<=", 20],
        ],
        label: "10..20",
    });

    assert.equal(parseNumericQuery("10.5", true).valid, false);
    assert.equal(parseNumericQuery("20..10", true).valid, false);
    assert.equal(parseNumericQuery("abc", false).valid, false);
});

test("buildColumnSearchDomain builds valid domains for all field types", () => {
    assert.deepEqual(
        buildColumnSearchDomain({ type: "char", string: "Name", searchable: true }, "name", " Azure "),
        {
            valid: true,
            domain: [["name", "ilike", "Azure"]],
            description: "Name: Azure",
        }
    );

    assert.deepEqual(
        buildColumnSearchDomain(
            {
                type: "selection",
                string: "Status",
                searchable: true,
                selection: [
                    ["draft", "Draft"],
                    ["done", "Done"],
                ],
            },
            "state",
            "done"
        ),
        {
            valid: true,
            domain: [["state", "=", "done"]],
            description: "Status: Done",
        }
    );

    assert.deepEqual(
        buildColumnSearchDomain({ type: "boolean", string: "Active", searchable: true }, "active", "false"),
        {
            valid: true,
            domain: [["active", "=", false]],
            description: "Active: No",
        }
    );

    assert.deepEqual(
        buildColumnSearchDomain({ type: "date", string: "Order Date", searchable: true }, "date_order", "2026-12-06"),
        {
            valid: true,
            domain: [["date_order", "=", "2026-12-06"]],
            description: "Order Date: 2026-12-06",
        }
    );

    assert.equal(
        buildColumnSearchDomain({ type: "date", string: "Date", searchable: true }, "date_order", "2026-02-30").valid,
        false
    );

    const dtResult = buildColumnSearchDomain(
        { type: "datetime", string: "Created On", searchable: true },
        "create_date",
        "2026-12-06"
    );
    assert.equal(dtResult.valid, true);
    assert.equal(dtResult.description, "Created On: 2026-12-06");
    assert.deepEqual(dtResult.domain, [
        ["create_date", ">=", formatUtcDatetime(new Date(2026, 11, 6, 0, 0, 0))],
        ["create_date", "<=", formatUtcDatetime(new Date(2026, 11, 6, 23, 59, 59))],
    ]);
});
