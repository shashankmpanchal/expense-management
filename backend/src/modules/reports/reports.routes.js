const express = require('express');
const { asyncHandler, HttpError } = require('../../utils/http');
const { buildMonthlyReport, buildYearlyReport } = require('../../utils/reportData');
const { reportToExcel, reportToPdf } = require('../../utils/exporters');

const router = express.Router();

const currentMonth = () => new Date().toISOString().slice(0, 7);
const currentYear = () => String(new Date().getUTCFullYear());

async function sendExport(res, report, format, baseName) {
  if (format === 'xlsx') {
    const buffer = await reportToExcel(report);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.xlsx"`);
    return res.send(Buffer.from(buffer));
  }
  if (format === 'pdf') {
    const buffer = await reportToPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pdf"`);
    return res.send(buffer);
  }
  throw new HttpError(400, 'format must be "xlsx" or "pdf"');
}

// ---- Monthly ----
router.get(
  '/monthly',
  asyncHandler(async (req, res) => {
    res.json(await buildMonthlyReport(req.user.id, req.query.month || currentMonth()));
  })
);

router.get(
  '/monthly/export',
  asyncHandler(async (req, res) => {
    const month = req.query.month || currentMonth();
    const report = await buildMonthlyReport(req.user.id, month);
    await sendExport(res, report, req.query.format, `expense-report-${month}`);
  })
);

// ---- Yearly ----
router.get(
  '/yearly',
  asyncHandler(async (req, res) => {
    res.json(await buildYearlyReport(req.user.id, req.query.year || currentYear()));
  })
);

router.get(
  '/yearly/export',
  asyncHandler(async (req, res) => {
    const year = req.query.year || currentYear();
    const report = await buildYearlyReport(req.user.id, year);
    await sendExport(res, report, req.query.format, `expense-report-${year}`);
  })
);

module.exports = router;
