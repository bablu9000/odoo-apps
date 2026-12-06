/** @odoo-module */

const UNSEARCHABLE_FIELD_TYPES = new Set([
    "binary",
    "json",
    "properties",
    "properties_definition",
]);

const NUMERIC_SEARCH_TYPES = new Set([
    "integer",
    "float",
    "monetary",
    "many2one_reference",
]);

const DATE_SEARCH_TYPES = new Set(["date", "datetime"]);

const RANGE_RE = /^\s*(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)\s*$/;
const OPERATOR_RE = /^\s*(>=|<=|!=|>|<|=)?\s*(-?\d+(?:\.\d+)?)\s*$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Determine the search input mode for a list view column.
 *
 * @param {Object|undefined} field Field metadata from props.list.fields
 * @param {Object|undefined} column Column descriptor from state.columns
 * @returns {"text"|"selection"|"boolean"|"numeric"|"date"|"datetime"|null}
 */
export function getColumnSearchType(field, column = null) {
    if (column && (column.type !== "field" || column.widget === "handle")) {
        return null;
    }
    if (!field || field.searchable === false || UNSEARCHABLE_FIELD_TYPES.has(field.type)) {
        return null;
    }
    if (field.type === "selection") {
        return "selection";
    }
    if (field.type === "boolean") {
        return "boolean";
    }
    if (NUMERIC_SEARCH_TYPES.has(field.type)) {
        return "numeric";
    }
    if (DATE_SEARCH_TYPES.has(field.type)) {
        return field.type;
    }
    return "text";
}

/**
 * Parse a numeric search expression supporting exact values, comparison
 * operators (>, <, >=, <=, !=, =), and inclusive ranges (a..b).
 *
 * @param {string} rawValue
 * @param {boolean} isInteger
 * @returns {{ empty?: boolean, valid: boolean, operators?: Array, label?: string }}
 */
export function parseNumericQuery(rawValue, isInteger = false) {
    const trimmed = String(rawValue ?? "").trim();
    if (!trimmed) {
        return { empty: true, valid: true, operators: [], label: "" };
    }

    const rangeMatch = RANGE_RE.exec(trimmed);
    if (rangeMatch) {
        const minVal = Number(rangeMatch[1]);
        const maxVal = Number(rangeMatch[2]);
        if (
            !Number.isFinite(minVal) ||
            !Number.isFinite(maxVal) ||
            minVal > maxVal ||
            (isInteger && (!Number.isInteger(minVal) || !Number.isInteger(maxVal)))
        ) {
            return { valid: false };
        }
        return {
            valid: true,
            operators: [
                [">=", minVal],
                ["<=", maxVal],
            ],
            label: `${minVal}..${maxVal}`,
        };
    }

    const opMatch = OPERATOR_RE.exec(trimmed);
    if (!opMatch) {
        return { valid: false };
    }

    const op = opMatch[1] || "=";
    const num = Number(opMatch[2]);
    if (!Number.isFinite(num) || (isInteger && !Number.isInteger(num))) {
        return { valid: false };
    }

    return {
        valid: true,
        operators: [[op, num]],
        label: op === "=" ? String(num) : `${op} ${num}`,
    };
}

/**
 * Format a JS Date object into Odoo's UTC datetime string ("YYYY-MM-DD HH:MM:SS").
 *
 * @param {Date} dateObj
 * @returns {string}
 */
export function formatUtcDatetime(dateObj) {
    return dateObj.toISOString().slice(0, 19).replace("T", " ");
}

/**
 * Validate an ISO date string ("YYYY-MM-DD") and return [year, month, day] or null.
 *
 * @param {string} value
 * @returns {number[]|null}
 */
function parseIsoDateParts(value) {
    const match = ISO_DATE_RE.exec(String(value ?? "").trim());
    if (!match) {
        return null;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const probe = new Date(year, month - 1, day);
    if (
        probe.getFullYear() !== year ||
        probe.getMonth() !== month - 1 ||
        probe.getDate() !== day
    ) {
        return null;
    }
    return [year, month, day];
}

/**
 * Build an Odoo domain and facet description for a column search value.
 *
 * @param {Object} field Field metadata
 * @param {string} fieldName Technical field name
 * @param {*} rawValue User input value
 * @param {Object} [options]
 * @param {string} [options.fieldLabel] Override display label (e.g. column.label)
 * @param {{ yes?: string, no?: string }} [options.booleanLabels] Translated Yes/No labels
 * @returns {{ valid: boolean, domain: Array, description: string }}
 */
export function buildColumnSearchDomain(field, fieldName, rawValue, options = {}) {
    const searchType = getColumnSearchType(field);
    if (!searchType) {
        return { valid: false, domain: [], description: "" };
    }

    if (rawValue === null || rawValue === undefined || String(rawValue).trim() === "") {
        return { valid: true, domain: [], description: "" };
    }

    const strValue = String(rawValue);
    const trimmed = strValue.trim();
    const label = options.fieldLabel || field.string || fieldName;

    if (searchType === "selection") {
        const match = (field.selection || []).find(([key]) => String(key) === strValue);
        if (!match) {
            return { valid: false, domain: [], description: "" };
        }
        return {
            valid: true,
            domain: [[fieldName, "=", match[0]]],
            description: `${label}: ${match[1]}`,
        };
    }

    if (searchType === "boolean") {
        const yesLabel = options.booleanLabels?.yes || "Yes";
        const noLabel = options.booleanLabels?.no || "No";
        if (trimmed === "true") {
            return {
                valid: true,
                domain: [[fieldName, "=", true]],
                description: `${label}: ${yesLabel}`,
            };
        }
        if (trimmed === "false") {
            return {
                valid: true,
                domain: [[fieldName, "=", false]],
                description: `${label}: ${noLabel}`,
            };
        }
        return { valid: false, domain: [], description: "" };
    }

    if (searchType === "numeric") {
        const isInteger = field.type === "integer" || field.type === "many2one_reference";
        const parsed = parseNumericQuery(trimmed, isInteger);
        if (!parsed.valid) {
            return { valid: false, domain: [], description: "" };
        }
        return {
            valid: true,
            domain: parsed.operators.map(([op, val]) => [fieldName, op, val]),
            description: `${label}: ${parsed.label}`,
        };
    }

    if (searchType === "date") {
        if (!parseIsoDateParts(trimmed)) {
            return { valid: false, domain: [], description: "" };
        }
        return {
            valid: true,
            domain: [[fieldName, "=", trimmed]],
            description: `${label}: ${trimmed}`,
        };
    }

    if (searchType === "datetime") {
        const parts = parseIsoDateParts(trimmed);
        if (!parts) {
            return { valid: false, domain: [], description: "" };
        }
        const [year, month, day] = parts;
        const startLocal = new Date(year, month - 1, day, 0, 0, 0);
        const endLocal = new Date(year, month - 1, day, 23, 59, 59);
        return {
            valid: true,
            domain: [
                [fieldName, ">=", formatUtcDatetime(startLocal)],
                [fieldName, "<=", formatUtcDatetime(endLocal)],
            ],
            description: `${label}: ${trimmed}`,
        };
    }

    return {
        valid: true,
        domain: [[fieldName, "ilike", trimmed]],
        description: `${label}: ${trimmed}`,
    };
}
