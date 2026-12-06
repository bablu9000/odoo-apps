/** @odoo-module */

import { SearchModel } from "@web/search/search_model";
import { patch } from "@web/core/utils/patch";

patch(SearchModel.prototype, {
    /**
     * Resolve the groupId for a query element in Odoo 18 (where groupId lives on
     * this.searchItems[elem.searchItemId], falling back to elem.groupId).
     */
    _getQueryElemGroupId(elem) {
        if (!elem) {
            return undefined;
        }
        return this.searchItems?.[elem.searchItemId]?.groupId ?? elem.groupId;
    },

    /**
     * Remove our column-search tracking metadata when its facet group is deactivated.
     */
    deactivateGroup(groupId) {
        if (this._columnSearchFilters) {
            for (const [fieldName, info] of Object.entries(this._columnSearchFilters)) {
                if (info.groupId === groupId) {
                    delete this._columnSearchFilters[fieldName];
                }
            }
        }
        return super.deactivateGroup(groupId);
    },

    /**
     * Return a map of active { [fieldName]: rawValue } synchronized with this.query.
     */
    getColumnSearchValues() {
        const values = {};
        if (!this._columnSearchFilters) {
            return values;
        }
        const activeSearchItemIds = new Set(this.query.map((elem) => elem.searchItemId));
        const activeGroupIds = new Set(
            this.query.map((elem) => this._getQueryElemGroupId(elem)).filter((id) => id !== undefined)
        );
        for (const [fieldName, info] of Object.entries(this._columnSearchFilters)) {
            const isActive =
                activeSearchItemIds.has(info.searchItemId) ||
                (info.groupId !== undefined && activeGroupIds.has(info.groupId));
            if (isActive) {
                values[fieldName] = info.rawValue;
            } else {
                delete this._columnSearchFilters[fieldName];
            }
        }
        return values;
    },

    /**
     * Remove a column filter from this.query without triggering _notify() yet,
     * so replacing a column filter only issues a single search RPC.
     */
    _removeColumnSearchFilterFromQuery(info) {
        if (!info) {
            return;
        }
        this.query = this.query.filter((elem) => {
            if (info.searchItemId !== undefined && elem.searchItemId === info.searchItemId) {
                return false;
            }
            if (info.groupId !== undefined && this._getQueryElemGroupId(elem) === info.groupId) {
                return false;
            }
            return true;
        });
        if (info.groupId !== undefined && this.domainParts) {
            for (const partName in this.domainParts) {
                if (this.domainParts[partName]?.groupId === info.groupId) {
                    this.setDomainParts({ [partName]: null });
                }
            }
        }
    },

    /**
     * Apply, replace, or clear the SearchModel filter associated with a column.
     *
     * @param {string} fieldName
     * @param {string} description
     * @param {Array} domain
     * @param {string} rawValue
     */
    setColumnSearchFilter(fieldName, description, domain, rawValue) {
        if (!this._columnSearchFilters) {
            this._columnSearchFilters = {};
        }
        const existing = this._columnSearchFilters[fieldName];

        if (domain && domain.length) {
            if (existing) {
                this._removeColumnSearchFilterFromQuery(existing);
                delete this._columnSearchFilters[fieldName];
            }
            const existingSearchItemIds = new Set(this.query.map((elem) => elem.searchItemId));
            this.createNewFilters([
                {
                    description,
                    domain,
                },
            ]);
            const added = this.query.find((elem) => !existingSearchItemIds.has(elem.searchItemId));
            if (added) {
                this._columnSearchFilters[fieldName] = {
                    searchItemId: added.searchItemId,
                    groupId: this._getQueryElemGroupId(added),
                    rawValue,
                };
            }
        } else if (existing) {
            delete this._columnSearchFilters[fieldName];
            if (existing.groupId !== undefined) {
                this.deactivateGroup(existing.groupId);
            } else {
                this._removeColumnSearchFilterFromQuery(existing);
                if (typeof this._checkComparisonStatus === "function") {
                    this._checkComparisonStatus();
                }
                this._notify();
            }
        }
    },

    /**
     * Clear all active column search filters in a single SearchModel update.
     */
    clearAllColumnSearchFilters() {
        if (!this._columnSearchFilters) {
            return;
        }
        const entries = Object.values(this._columnSearchFilters);
        this._columnSearchFilters = {};
        if (!entries.length) {
            return;
        }
        const lastEntry = entries.pop();
        for (const entry of entries) {
            this._removeColumnSearchFilterFromQuery(entry);
        }
        if (lastEntry.groupId !== undefined) {
            this.deactivateGroup(lastEntry.groupId);
        } else {
            this._removeColumnSearchFilterFromQuery(lastEntry);
            if (typeof this._checkComparisonStatus === "function") {
                this._checkComparisonStatus();
            }
            this._notify();
        }
    },
});
