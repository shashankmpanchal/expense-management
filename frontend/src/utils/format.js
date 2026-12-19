import api from '../api/client';

export const COLORS = ['#4f46e5', '#0d9488', '#f59e0b', '#e11d48', '#0891b2', '#7c3aed', '#16a34a', '#ea580c', '#db2777', '#64748b'];

export const PAYMENT_MODES = ['UPI', 'Card', 'Cash', 'Net Banking', 'Cheque', 'Auto Debit'];
export const ACCOUNT_TYPES = ['Savings', 'Current', 'Credit Card', 'Salary', 'Wallet'];

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export const money = (n) => inr.format(Number(n) || 0);

// "2026-12" -> "Dec 2026"
export function monthLabel(month) {
  if (!month) return '';
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

// Local date helpers (YYYY-MM-DD / YYYY-MM)
export const todayStr = () => new Date().toLocaleDateString('en-CA');
export const currentMonthStr = () => todayStr().slice(0, 7);
export const currentYearStr = () => todayStr().slice(0, 4);

// Downloads a file from an authenticated endpoint (used for Excel / PDF export).
export async function downloadFile(path, params, filename) {
  const res = await api.get(path, { params, responseType: 'blob' });
  const url = window.URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

// Axios gives error bodies as Blob for blob requests; read the message out of it.
export async function blobErrMsg(err) {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message;
    } catch {
      return 'Download failed';
    }
  }
  return err.response?.data?.message || err.message || 'Download failed';
}
