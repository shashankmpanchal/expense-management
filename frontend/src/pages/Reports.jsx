import { useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api, { errMsg } from '../api/client';
import {
  COLORS, blobErrMsg, currentMonthStr, currentYearStr, downloadFile, formatDate, money,
} from '../utils/format';

export default function Reports() {
  const [tab, setTab] = useState('monthly');
  const [month, setMonth] = useState(currentMonthStr());
  const [year, setYear] = useState(currentYearStr());
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    let active = true;
    setReport(null);
    setError('');
    const params = tab === 'monthly' ? { month } : { year };
    if (tab === 'yearly' && !/^\d{4}$/.test(String(year))) return undefined;
    api
      .get(`/reports/${tab}`, { params })
      .then((res) => active && setReport(res.data))
      .catch((err) => active && setError(errMsg(err)));
    return () => { active = false; };
  }, [tab, month, year]);

  const onDownload = async (format) => {
    setError('');
    setDownloading(format);
    const params = tab === 'monthly' ? { month, format } : { year, format };
    const name = `expense-report-${tab === 'monthly' ? month : year}.${format}`;
    try {
      await downloadFile(`/reports/${tab}/export`, params, name);
    } catch (err) {
      setError(await blobErrMsg(err));
    } finally {
      setDownloading('');
    }
  };

  const maxCategory = report?.byCategory?.[0]?.total || 1;
  const chartData = tab === 'monthly'
    ? report?.daily?.map((d) => ({ label: String(d.day), total: d.total }))
    : report?.months?.map((m) => ({ label: m.name.slice(0, 3), total: m.total }));

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Reports</h1>
          <p>Monthly and yearly summaries you can download.</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-teal" disabled={!report || !!downloading} onClick={() => onDownload('xlsx')}>
            {downloading === 'xlsx' ? 'Preparing…' : '⬇ Excel'}
          </button>
          <button className="btn btn-danger" disabled={!report || !!downloading} onClick={() => onDownload('pdf')}>
            {downloading === 'pdf' ? 'Preparing…' : '⬇ PDF'}
          </button>
        </div>
      </div>

      <div className="card mb" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="tabs">
          <button className={tab === 'monthly' ? 'active' : ''} onClick={() => setTab('monthly')}>Monthly</button>
          <button className={tab === 'yearly' ? 'active' : ''} onClick={() => setTab('yearly')}>Yearly</button>
        </div>
        {tab === 'monthly' ? (
          <input className="input" style={{ width: 190 }} type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        ) : (
          <input className="input" style={{ width: 120 }} type="number" min="2000" max="2100" value={year} onChange={(e) => setYear(e.target.value)} />
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!report && !error && <div className="loading">Loading report…</div>}

      {report && (
        <>
          <div className="grid grid-3 mb">
            <div className="card stat">
              <div className="label">{tab === 'monthly' ? 'Month' : 'Year'}</div>
              <div className="value" style={{ fontSize: 22 }}>{report.label}</div>
            </div>
            <div className="card stat teal">
              <div className="label">Total spent</div>
              <div className="value">{money(report.total)}</div>
            </div>
            <div className="card stat amber">
              <div className="label">Transactions</div>
              <div className="value">{report.count}</div>
            </div>
          </div>

          {report.count === 0 ? (
            <div className="card empty">No expenses recorded for {report.label}.</div>
          ) : (
            <>
              <div className="card mb">
                <h3>{tab === 'monthly' ? 'Spending by day' : 'Spending by month'}</h3>
                <div className="chart-box">
                  <ResponsiveContainer>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                      <Tooltip formatter={(v) => money(v)} cursor={{ fill: '#eef2ff' }} />
                      <Bar dataKey="total" name="Spent" fill="#0d9488" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-2 mb">
                <div className="card">
                  <h3>By category</h3>
                  {report.byCategory.map((c, i) => (
                    <div className="bar-row" key={c.name}>
                      <div className="top"><span>{c.name} <span className="muted">({c.count})</span></span><span className="amount">{money(c.total)}</span></div>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(c.total / maxCategory) * 100}%`, background: COLORS[i % COLORS.length] }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="card">
                  <h3>By bank account</h3>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Bank</th><th className="right">Txns</th><th className="right">Amount</th></tr></thead>
                      <tbody>
                        {report.byBank.map((b) => (
                          <tr key={b.name}>
                            <td>🏦 {b.name}</td>
                            <td className="right muted">{b.count}</td>
                            <td className="right amount">{money(b.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {tab === 'yearly' && (
                <div className="card mb">
                  <h3>Month-wise totals</h3>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Month</th><th className="right">Txns</th><th className="right">Amount</th></tr></thead>
                      <tbody>
                        {report.months.map((m) => (
                          <tr key={m.month}>
                            <td>{m.name}</td>
                            <td className="right muted">{m.count}</td>
                            <td className="right amount">{money(m.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="card">
                <h3>All transactions</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Date</th><th>Category</th><th>Bank</th><th>Mode</th><th>Notes</th><th className="right">Amount</th></tr>
                    </thead>
                    <tbody>
                      {report.transactions.map((t) => (
                        <tr key={t.id}>
                          <td>{formatDate(t.date)}</td>
                          <td><span className="badge">{t.category}</span> {t.subCategory && <span className="muted">{t.subCategory}</span>}</td>
                          <td>{t.bank}</td>
                          <td><span className="badge gray">{t.paymentMode}</span></td>
                          <td className="muted">{t.notes || '—'}</td>
                          <td className="right amount">{money(t.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
