const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
const HEADER_FONT = { bold: true, color: { argb: 'FFFFFFFF' } };
const MONEY_FMT = '"₹"#,##0.00';

function styleHeader(row) {
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: 'middle' };
  });
  row.height = 20;
}

function addTable(sheet, columns, rows, moneyKeys = []) {
  sheet.columns = columns;
  styleHeader(sheet.getRow(1));
  rows.forEach((r) => sheet.addRow(r));
  moneyKeys.forEach((key) => {
    sheet.getColumn(key).numFmt = MONEY_FMT;
  });
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
}

// ---------- Excel ----------
async function reportToExcel(report) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Expense Management';
  wb.created = new Date();

  const summary = wb.addWorksheet('Summary');
  summary.columns = [{ width: 28 }, { width: 22 }];
  summary.addRow([`${report.type === 'yearly' ? 'Yearly' : 'Monthly'} Expense Report`]).font = {
    bold: true,
    size: 16,
    color: { argb: 'FF4F46E5' },
  };
  summary.addRow(['Period', report.label]);
  summary.addRow(['Total spent', report.total]).getCell(2).numFmt = MONEY_FMT;
  summary.addRow(['Transactions', report.count]);
  summary.getColumn(1).font = { bold: true };

  addTable(
    wb.addWorksheet('By Category'),
    [
      { header: 'Category', key: 'name', width: 26 },
      { header: 'Transactions', key: 'count', width: 14 },
      { header: 'Total', key: 'total', width: 18 },
    ],
    report.byCategory,
    ['total']
  );

  addTable(
    wb.addWorksheet('By Bank'),
    [
      { header: 'Bank', key: 'name', width: 26 },
      { header: 'Transactions', key: 'count', width: 14 },
      { header: 'Total', key: 'total', width: 18 },
    ],
    report.byBank,
    ['total']
  );

  if (report.type === 'yearly') {
    addTable(
      wb.addWorksheet('By Month'),
      [
        { header: 'Month', key: 'name', width: 18 },
        { header: 'Transactions', key: 'count', width: 14 },
        { header: 'Total', key: 'total', width: 18 },
      ],
      report.months,
      ['total']
    );
  } else {
    addTable(
      wb.addWorksheet('By Day'),
      [
        { header: 'Day', key: 'day', width: 10 },
        { header: 'Total', key: 'total', width: 18 },
      ],
      report.daily.filter((d) => d.total > 0),
      ['total']
    );
  }

  addTable(
    wb.addWorksheet('Transactions'),
    [
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Category', key: 'category', width: 22 },
      { header: 'Sub-category', key: 'subCategory', width: 22 },
      { header: 'Bank', key: 'bank', width: 22 },
      { header: 'Payment mode', key: 'paymentMode', width: 16 },
      { header: 'Amount', key: 'amount', width: 16 },
      { header: 'Notes', key: 'notes', width: 40 },
    ],
    report.transactions,
    ['amount']
  );

  return wb.xlsx.writeBuffer();
}

// ---------- PDF ----------
const money = (n) =>
  'Rs. ' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function reportToPdf(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = () => doc.page.height - doc.page.margins.bottom;

    // Header band
    doc.rect(0, 0, doc.page.width, 90).fill('#4F46E5');
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(20)
      .text(`${report.type === 'yearly' ? 'Yearly' : 'Monthly'} Expense Report`, left, 28);
    doc.font('Helvetica').fontSize(12).text(report.label, left, 56);
    doc.fillColor('#1E293B');
    doc.y = 110;

    // Totals
    doc.font('Helvetica-Bold').fontSize(14).text(`Total spent: ${money(report.total)}`, left);
    doc.font('Helvetica').fontSize(10).fillColor('#64748B')
      .text(`${report.count} transaction${report.count === 1 ? '' : 's'}`, left);
    doc.moveDown(1);

    // Generic table helper. cols: [{ label, width (fraction), align, get(row) }]
    function table(title, cols, rows) {
      if (doc.y + 60 > bottom()) doc.addPage();
      doc.fillColor('#4F46E5').font('Helvetica-Bold').fontSize(12).text(title, left, doc.y);
      doc.moveDown(0.4);

      const drawHeader = () => {
        const y = doc.y;
        doc.rect(left, y, width, 20).fill('#EEF2FF');
        let x = left;
        doc.fillColor('#3730A3').font('Helvetica-Bold').fontSize(9);
        cols.forEach((c) => {
          const w = width * c.width;
          doc.text(c.label, x + 4, y + 6, { width: w - 8, align: c.align || 'left', lineBreak: false });
          x += w;
        });
        doc.y = y + 22;
      };

      drawHeader();
      if (rows.length === 0) {
        doc.fillColor('#64748B').font('Helvetica-Oblique').fontSize(9).text('No data', left + 4, doc.y);
        doc.moveDown(1);
        return;
      }

      rows.forEach((row, i) => {
        if (doc.y + 18 > bottom()) {
          doc.addPage();
          drawHeader();
        }
        const y = doc.y;
        if (i % 2 === 1) doc.rect(left, y - 2, width, 16).fill('#F8FAFC');
        let x = left;
        doc.fillColor('#1E293B').font('Helvetica').fontSize(9);
        cols.forEach((c) => {
          const w = width * c.width;
          doc.text(String(c.get(row) ?? ''), x + 4, y, {
            width: w - 8,
            align: c.align || 'left',
            lineBreak: false,
            ellipsis: true,
          });
          x += w;
        });
        doc.y = y + 16;
      });
      doc.moveDown(1);
    }

    table('By Category', [
      { label: 'Category', width: 0.5, get: (r) => r.name },
      { label: 'Txns', width: 0.15, align: 'right', get: (r) => r.count },
      { label: 'Total', width: 0.35, align: 'right', get: (r) => money(r.total) },
    ], report.byCategory);

    table('By Bank', [
      { label: 'Bank', width: 0.5, get: (r) => r.name },
      { label: 'Txns', width: 0.15, align: 'right', get: (r) => r.count },
      { label: 'Total', width: 0.35, align: 'right', get: (r) => money(r.total) },
    ], report.byBank);

    if (report.type === 'yearly') {
      table('By Month', [
        { label: 'Month', width: 0.5, get: (r) => r.name },
        { label: 'Txns', width: 0.15, align: 'right', get: (r) => r.count },
        { label: 'Total', width: 0.35, align: 'right', get: (r) => money(r.total) },
      ], report.months);
    }

    table('Transactions', [
      { label: 'Date', width: 0.14, get: (r) => r.date },
      { label: 'Category', width: 0.22, get: (r) => r.subCategory ? `${r.category} / ${r.subCategory}` : r.category },
      { label: 'Bank', width: 0.18, get: (r) => r.bank },
      { label: 'Mode', width: 0.12, get: (r) => r.paymentMode },
      { label: 'Notes', width: 0.17, get: (r) => r.notes },
      { label: 'Amount', width: 0.17, align: 'right', get: (r) => money(r.amount) },
    ], report.transactions);

    doc.end();
  });
}

module.exports = { reportToExcel, reportToPdf };
