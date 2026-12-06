# -*- coding: utf-8 -*-
{
    "name": "List View Column Search",
    "version": "18.0.1.0.0",
    "category": "Extra Tools",
    "summary": "Add an inline search input section under every column header in Odoo 18 list views",
    "description": """
List View Column Search
=======================
Adds a dedicated column-level search bar row directly beneath the column headers
of every standalone list view in Odoo 18.

Features:
- Automatic inline search inputs for every searchable field in any list view
- Smart field-type controls:
  * Char / Text / HTML / Relational (Many2one, Many2many, One2many): case-insensitive substring (ilike) search
  * Selection: dropdown populated from the field's selection options
  * Boolean: Yes / No / All dropdown
  * Integer / Float / Monetary: exact match, comparisons (>, <, >=, <=, !=), and ranges (e.g. 100..500)
  * Date & Datetime: native date picker (with automatic local-to-UTC day range conversion for Datetime)
- Full synchronization with Odoo's SearchBar facets (clearing a facet clears the column input and vice versa)
- Safely skips inline One2many/Many2many sublists inside Form views and non-searchable computed fields
- Per-column clear button and Clear All button
    """,
    "author": "Golu Prajapati",
    "company": "Golu Prajapati",
    "maintainer": "Golu Prajapati",
    "price": 40.7,
    "currency": "USD",
    "license": "OPL-1",
    "depends": ["web"],
    "images": [
        "static/description/banner.png",
    ],
    "assets": {
        "web.assets_backend": [
            "web_list_column_search/static/src/views/list/column_search_utils.js",
            (
                "after",
                "web/static/src/search/search_model.js",
                "web_list_column_search/static/src/views/list/search_model_patch.js",
            ),
            (
                "after",
                "web/static/src/views/list/list_renderer.js",
                "web_list_column_search/static/src/views/list/list_renderer.js",
            ),
            (
                "after",
                "web/static/src/views/list/list_renderer.xml",
                "web_list_column_search/static/src/views/list/list_renderer.xml",
            ),
            "web_list_column_search/static/src/views/list/list_renderer.scss",
        ],
    },
    "installable": True,
    "application": False,
    "auto_install": False,
}
