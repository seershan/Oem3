async function buildExportWorkbookBuffer(groups) {
  const oemsSet = new Set();
  for (const g of groups) {
    for (const entry of g.entries || []) oemsSet.add(entry.oem);
  }
  const oems = Array.from(oemsSet).sort();

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('OEM Matrix Comparison', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const headers = ['Description', 'Parameter', ...oems, 'Has Differences'];
  const headerRow = sheet.addRow(headers);

  // Royal-blue executive header styling
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF003B73' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FFFF6B00' } }
    };
  });

  for (const group of groups) {
    for (const param of group.parameterKeys || []) {
      const distinctVals = new Set();
      const oemCells = [];

      for (const oem of oems) {
        const matches = (group.entries || []).filter((e) => e.oem === oem);
        const rawVals = matches.flatMap((m) =>
          String(m.parameters?.[param] ?? '').split('|')
        );
        const uniqueVals = deduplicateValues(rawVals);
        const cellText = uniqueVals.join(' | ');
        oemCells.push(cellText);
        if (cellText) distinctVals.add(cellText.toLowerCase());
      }

      const isDiff = distinctVals.size > 1;
      const row = sheet.addRow([
        group.description,
        param,
        ...oemCells,
        isDiff ? 'Yes' : 'No'
      ]);

      row.eachCell((cell, colNumber) => {
        cell.alignment = { vertical: 'middle', wrapText: true };
        cell.border = {
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } }
        };
        if (colNumber <= 2) {
          cell.font = { bold: true, color: { argb: 'FF002B5C' } };
        }
        if (isDiff) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3E6' } };
          if (colNumber === headers.length) {
            cell.font = { bold: true, color: { argb: 'FFCC5200' } };
          }
        }
      });
    }
  }

  // Auto-fit column widths
  sheet.columns.forEach((col, i) => {
    let maxLen = headers[i].length;
    col.eachCell({ includeEmpty: true }, (cell) => {
      const valLen = String(cell.value ?? '').length;
      if (valLen > maxLen) maxLen = valLen;
    });
    col.width = Math.min(Math.max(maxLen + 4, 14), 42);
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
