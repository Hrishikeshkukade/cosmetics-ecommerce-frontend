# usage: fill.py template.xlsx out.xlsx new_sku existing_sku
import sys, openpyxl
src, out, new_sku, existing_sku = sys.argv[1:5]
wb = openpyxl.load_workbook(src)
ws = wb['Products']
for r in range(2, ws.max_row + 1):
    for c in range(1, ws.max_column + 1):
        ws.cell(r, c).value = None
rows = [
    [new_sku, 'E2E Imported Toner 200ml', 'Skin Care', 'Lumiere', 450, 399, 1, 5, '200 ml', None, 'Imported in the E2E run', None, None, 'No', 30, 'IMP-1', '06/2028', 210],
    [existing_sku, None, None, None, None, None, None, None, None, None, None, None, None, None, 12, 'IMP-2', '2029-01-31', 300],
    [None, 'Toner without brand', 'Skin Care', None, 300, None, None, None, None, None, None, None, None, None, None, None, None, None],
]
for i, row in enumerate(rows, start=2):
    for j, v in enumerate(row, start=1):
        ws.cell(i, j).value = v
wb.save(out)
