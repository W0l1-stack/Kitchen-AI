export const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

export const CATEGORIES = ['Proteins', 'Vegetables', 'Grains & Carbs', 'Dairy & Eggs', 'Pantry & Oils', 'Spices & Seasoning', 'Other'];
export const STATUSES = ['In Stock', 'Low Stock', 'Out of Stock'];
export const DIET_GOALS = ['Balanced', 'High Protein', 'Low Carb', 'Vegetarian', 'Budget-Friendly', 'Quick & Easy'];

export const STATUS_STYLES = {
  'In Stock': 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  'Low Stock': 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  'Out of Stock': 'bg-rose-50 text-rose-600 ring-1 ring-rose-200',
};

export const CURRENCIES = {
  NGN: '\u20a6', USD: '$', GBP: '\u00a3', EUR: '\u20ac',
  GHS: 'GH\u20b5', KES: 'KSh', ZAR: 'R', INR: '\u20b9',
  CAD: 'C$', AUD: 'A$'
};

export const safeConfirm = (msg) => {
  try { return window.confirm(msg); } catch { return true; }
};

export const extractJson = (text) => {
  if (!text) throw new Error('Empty response');
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{'), end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON found');
  return JSON.parse(t.slice(start, end + 1));
};

export const daysUntil = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d - now) / 86400000);
};

export const INITIAL_INGREDIENTS = [
  { id: '1', name: 'Chicken Breast', category: 'Proteins', quantity: '500g', status: 'In Stock', expiry: iso(1) },
  { id: '2', name: 'Broccoli', category: 'Vegetables', quantity: '2 heads', status: 'In Stock', expiry: iso(5) },
  { id: '3', name: 'Sweet Potatoes', category: 'Grains & Carbs', quantity: '4 medium', status: 'In Stock', expiry: '' },
  { id: '4', name: 'Brown Rice', category: 'Grains & Carbs', quantity: '1kg', status: 'In Stock', expiry: '' },
  { id: '5', name: 'Olive Oil', category: 'Pantry & Oils', quantity: 'Half bottle', status: 'In Stock', expiry: '' },
  { id: '6', name: 'Garlic', category: 'Pantry & Oils', quantity: '1 bulb', status: 'In Stock', expiry: '' },
  { id: '7', name: 'Greek Yogurt', category: 'Dairy & Eggs', quantity: '500g', status: 'In Stock', expiry: iso(3) },
  { id: '8', name: 'Spinach', category: 'Vegetables', quantity: '1 bag', status: 'Low Stock', expiry: iso(2) },
];

export const callAIWithRetry = async (body, retries = 4, delay = 1000) => {
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (r.ok) return await r.json();
    } catch (err) {
      if (i === retries - 1) throw err;
    }
    await new Promise((res) => setTimeout(res, delay * Math.pow(2, i)));
  }
  throw new Error('Failed after multiple attempts');
};
