import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api, { errMsg } from '../api/client';
import { COLORS, currentMonthStr, formatDate, money, todayStr } from '../utils/format';

export default function Dashboard() {
  const [month, setMonth] = useState(currentMonthStr());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    api
      .get('/dashboard/monthly', { params: { month } })
      .then((res) => active && setData(res.data))
      .catch((err) => active && setError(errMsg(err)));
    return () => { active = false; };
  }, [month]);

  const maxCategory = data?.byCategory?.[0]?.total || 1;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>
            {data
              ? `Your spending for ${data.label}`
              : 'Loading your spending…'}
          </p>
        </div>
        <div className="header-actions">
          <input
            className="input"
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            max={currentMonthStr()}
          />
          <Link to="/expenses" className="btn">
            + Add expense
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {!data && !error && <div className="loading">Loading…</div>}

      {data && (
        <>
          <div className="grid grid-4 mb">
            <div className="card stat">
              <div className="label">Total spent</div>
              <div className="value">{money(data.total)}</div>
              <div className="sub">
                {data.count} transaction{data.count === 1 ? '' : 's'}
              </div>
            </div>
            <div className="card stat teal">
              <div className="label">vs last month</div>
              <div className="value">
                {data.changePercent === null ? (
                  '—'
                ) : (
                  <span className={data.changePercent > 0 ? 'up' : 'down'}>
                    {data.changePercent > 0 ? '▲' : '▼'}{' '}
                    {Math.abs(data.changePercent)}%
                  </span>
                )}
              </div>
              <div className="sub">Last month: {money(data.previousTotal)}</div>
            </div>
            <div className="card stat amber">
              <div className="label">Daily average</div>
              <div className="value">{money(data.dailyAverage)}</div>
              <div className="sub">Across the whole month</div>
            </div>
            <div className="card stat rose">
              <div className="label">Biggest expense</div>
              <div className="value">
                {data.highestExpense ? money(data.highestExpense.amount) : '—'}
              </div>
              <div className="sub">
                {data.highestExpense
                  ? `${data.highestExpense.category} · ${formatDate(data.highestExpense.date)}`
                  : 'No expenses yet'}
              </div>
            </div>
          </div>

          {data.count === 0 ? (
            <div className="card empty">
              No expenses recorded for {data.label}.{' '}
              <Link to="/expenses">Add your first expense</Link>.
            </div>
          ) : (
            <>
              <div className="grid grid-2 mb">
                <div className="card">
                  <h3>Spending by category</h3>
                  <div className="chart-box">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={data.byCategory}
                          dataKey="total"
                          nameKey="name"
                          innerRadius={55}
                          outerRadius={95}
                          paddingAngle={2}
                        >
                          {data.byCategory.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => money(v)} />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card">
                  <h3>Last 6 months</h3>
                  <div className="chart-box">
                    <ResponsiveContainer>
                      <BarChart data={data.trend}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e2e8f0"
                        />
                        <XAxis
                          dataKey="label"
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={60}
                          tickFormatter={(v) =>
                            v >= 1000 ? `${v / 1000}k` : v
                          }
                        />
                        <Tooltip
                          formatter={(v) => money(v)}
                          cursor={{ fill: '#eef2ff' }}
                        />
                        <Bar
                          dataKey="total"
                          name="Spent"
                          fill="#4f46e5"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-2 mb">
                <div className="card">
                  <h3>Category breakdown</h3>
                  {data.byCategory.map((c, i) => (
                    <div className="bar-row" key={c.name}>
                      <div className="top">
                        <span>{c.name}</span>
                        <span className="amount">{money(c.total)}</span>
                      </div>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${(c.total / maxCategory) * 100}%`,
                            background: COLORS[i % COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="card">
                  <h3>Spent from each bank account</h3>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Bank</th>
                          <th className="right">Txns</th>
                          <th className="right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byBank.map((b) => (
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

              <div className="card">
                <h3>Recent expenses</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Category</th>
                        <th>Bank</th>
                        <th>Status</th>
                        <th className="right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent.map((t) => (
                        <tr key={t.id}>
                          <td>{formatDate(t.date)}</td>
                          <td>
                            <span className="badge">{t.category}</span>{' '}
                            {t.subCategory && (
                              <span className="muted">{t.subCategory}</span>
                            )}
                          </td>
                          <td>{t.bank}</td>
                          <td>
                            <span
                              onClick={() => onUpdatePaymentStatus(e)}
                              className={`btn badge ${t.paymentStatus === 'PAID' ? 'green' : 'red'}`}
                            >
                              {t.paymentStatus}
                            </span>
                          </td>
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
