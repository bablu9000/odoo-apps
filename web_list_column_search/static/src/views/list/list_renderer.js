/** @odoo-module */

import { ListRenderer } from "@web/views/list/list_renderer";
import { patch } from "@web/core/utils/patch";
import { _t } from "@web/core/l10n/translation";
import { useBus } from "@web/core/utils/hooks";
import { onWillUnmount, useState } from "@odoo/owl";
import { buildColumnSearchDomain, getColumnSearchType } from "./column_search_utils";

const SEARCH_DEBOUNCE_MS = 400;

patch(ListRenderer.prototype, {
    setup() {
        super.setup(...arguments);
        this._columnSearchTimers = {};
        const initialValues = this.isColumnSearchEnabled
            ? this.env.searchModel.getColumnSearchValues()
            : {};
        this.columnSearchState = useState({
            values: { ...initialValues },
            invalid: {},
        });

        if (this.env.searchModel) {
            useBus(this.env.searchModel, "update", this._syncColumnSearchFromSearchModel);
        }

        onWillUnmount(() => {
            for (const timer of Object.values(this._columnSearchTimers)) {
                clearTimeout(timer);
            }
            this._columnSearchTimers = {};
        });
    },

    /**
     * Enable column search on all standalone list views backed by a SearchModel,
     * excluding inline One2many/Many2many sublists inside Form views.
     */
    get isColumnSearchEnabled() {
        return Boolean(
            !this.isX2Many &&
                this.env.searchModel &&
                this.env.config?.viewType !== "form" &&
                this.props.list &&
                (!this.env.searchModel.resModel ||
                    this.props.list.resModel === this.env.searchModel.resModel)
        );
    },

    get hasActiveColumnFilters() {
        return Object.values(this.columnSearchState.values).some(
            (val) => val !== undefined && val !== null && String(val).trim() !== ""
        );
    },

    _syncColumnSearchFromSearchModel() {
        if (!this.isColumnSearchEnabled) {
            return;
        }
        const activeValues = this.env.searchModel.getColumnSearchValues();
        for (const [fieldName, rawValue] of Object.entries(activeValues)) {
            this.columnSearchState.values[fieldName] = rawValue;
            delete this.columnSearchState.invalid[fieldName];
        }
        for (const fieldName of Object.keys(this.columnSearchState.values)) {
            if (
                !(fieldName in activeValues) &&
                !this._columnSearchTimers[fieldName] &&
                !this.columnSearchState.invalid[fieldName]
            ) {
                delete this.columnSearchState.values[fieldName];
            }
        }
    },

    getColumnSearchType(column) {
        if (!column || column.type !== "field") {
            return null;
        }
        const field = this.fields?.[column.name] ?? this.props.list?.fields?.[column.name];
        return getColumnSearchType(field, column);
    },

    getColumnSearchValue(column) {
        return this.columnSearchState.values[column.name] ?? "";
    },

    isColumnSearchInvalid(column) {
        return Boolean(this.columnSearchState.invalid[column.name]);
    },

    getSelectionOptions(column) {
        const field = this.fields?.[column.name] ?? this.props.list?.fields?.[column.name];
        return field?.selection || [];
    },

    isSelectionOptionSelected(column, opt) {
        return this.getColumnSearchValue(column) === String(opt[0]);
    },

    getColumnSearchPlaceholder(column) {
        const searchType = this.getColumnSearchType(column);
        if (searchType === "numeric") {
            return _t("=, >, <, a..b");
        }
        return _t("Search...");
    },

    _clearDebounceTimer(fieldName) {
        if (this._columnSearchTimers[fieldName]) {
            clearTimeout(this._columnSearchTimers[fieldName]);
            delete this._columnSearchTimers[fieldName];
        }
    },

    _applyColumnSearch(column, rawValue) {
        if (!this.isColumnSearchEnabled) {
            return;
        }
        const fieldName = column.name;
        const field = this.fields?.[fieldName] ?? this.props.list?.fields?.[fieldName];
        if (!field) {
            return;
        }

        const result = buildColumnSearchDomain(field, fieldName, rawValue, {
            fieldLabel: column.label || field.string || fieldName,
            booleanLabels: {
                yes: _t("Yes"),
                no: _t("No"),
            },
        });

        if (!result.valid) {
            this.columnSearchState.invalid[fieldName] = true;
            return;
        }

        delete this.columnSearchState.invalid[fieldName];
        this.env.searchModel.setColumnSearchFilter(
            fieldName,
            result.description,
            result.domain,
            rawValue
        );
    },

    onColumnSearchInput(column, ev) {
        const fieldName = column.name;
        const rawValue = ev.target.value;
        this.columnSearchState.values[fieldName] = rawValue;
        this._clearDebounceTimer(fieldName);

        if (String(rawValue).trim() === "") {
            delete this.columnSearchState.invalid[fieldName];
            this._applyColumnSearch(column, "");
            return;
        }

        this._columnSearchTimers[fieldName] = setTimeout(() => {
            delete this._columnSearchTimers[fieldName];
            this._applyColumnSearch(column, this.columnSearchState.values[fieldName] ?? "");
        }, SEARCH_DEBOUNCE_MS);
    },

    onColumnSearchChange(column, ev) {
        const fieldName = column.name;
        const rawValue = ev.target.value;
        this.columnSearchState.values[fieldName] = rawValue;
        this._clearDebounceTimer(fieldName);
        this._applyColumnSearch(column, rawValue);
    },

    onColumnSearchKeydown(column, ev) {
        ev.stopPropagation();
        const fieldName = column.name;
        if (ev.key === "Enter") {
            ev.preventDefault();
            this._clearDebounceTimer(fieldName);
            this._applyColumnSearch(column, ev.target.value);
        } else if (ev.key === "Escape") {
            ev.preventDefault();
            this.onClearColumnSearch(column);
        }
    },

    onClearColumnSearch(column) {
        const fieldName = column.name;
        this._clearDebounceTimer(fieldName);
        delete this.columnSearchState.values[fieldName];
        delete this.columnSearchState.invalid[fieldName];
        this._applyColumnSearch(column, "");
    },

    onClearAllColumnSearches() {
        for (const fieldName of Object.keys(this._columnSearchTimers)) {
            this._clearDebounceTimer(fieldName);
        }
        for (const key of Object.keys(this.columnSearchState.values)) {
            delete this.columnSearchState.values[key];
        }
        for (const key of Object.keys(this.columnSearchState.invalid)) {
            delete this.columnSearchState.invalid[key];
        }
        if (this.isColumnSearchEnabled) {
            this.env.searchModel.clearAllColumnSearchFilters();
        }
    },
});
