# List View Column Search (`web_list_column_search`)

Odoo 18 addon that adds an inline search row beneath every column header in standalone list views.

## Features

- **Applies globally to every list view** (`web.ListRenderer` extension) while safely skipping inline `One2many` / `Many2many` sublists in Form views and non-searchable computed fields.
- **Type-aware search controls**:
  - `char`, `text`, `html`, `many2one`, `many2many`, `one2many`, `reference`: debounced `ilike` text search.
  - `selection`: dropdown populated from the field's selection values.
  - `boolean`: `All` / `Yes` / `No` dropdown.
  - `integer`, `float`, `monetary`: supports exact match (`42`), comparison operators (`> 10`, `>= 10`, `< 50`, `<= 50`, `!= 0`), and inclusive ranges (`100..500`).
  - `date`, `datetime`: native date picker (converting local calendar day bounds to UTC for `datetime` fields).
- **Bidirectional SearchBar sync**: column filters appear as native facets in Odoo's SearchBar; removing a facet chip clears the corresponding column input.
- **Keyboard shortcuts**: `Enter` applies immediately, `Escape` clears the focused column filter.

## Installation

1. Ensure the `odoo_18` addons path includes this directory.
2. Update the Apps list in Odoo 18.
3. Install **List View Column Search** (`web_list_column_search`).
