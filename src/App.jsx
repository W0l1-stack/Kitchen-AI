import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import {
  ChefHat, Plus, Trash2, Check, Sparkles, ShoppingCart, Calendar, Layers, Clock,
  Utensils, Flame, ArrowRight, Info, AlertCircle, RotateCcw, ChevronRight, ChevronLeft,
  ChevronDown, X, Loader2, CheckSquare, Square, PackagePlus, Eraser, MapPin, Wallet,
  Store, Repeat, Activity, TrendingUp, TrendingDown, Tag, Home, Menu,
} from 'lucide-react';
import { usePersistentState } from './usePersistentState';
const StoreMap = lazy(() => import('./StoreMap'));
import Carousel from './components/Carousel';
import TipCard from './components/TipCard';
import { PlanSkeleton, Sk } from './components/Skeleton';
import Sparkline from './components/Sparkline';
import ExpiryChip from './components/ExpiryChip';
import {
  iso, INITIAL_INGREDIENTS, CATEGORIES, STATUSES, DIET_GOALS,
  STATUS_STYLES, CURRENCIES, safeConfirm, extractJson, daysUntil, callAIWithRetry,
} from './utils/helpers';

export default function App() {
  const [activeTab, setActiveTab] = useState('home');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [ingredients, setIngredients] = usePersistentState('preppro.ingredients', INITIAL_INGREDIENTS);

  const [newIngName, setNewIngName] = useState('');
  const [newIngCategory, setNewIngCategory] = useState('Proteins');
  const [newIngQuantity, setNewIngQuantity] = useState('');
  const [newIngStatus, setNewIngStatus] = useState('In Stock');
  const [newIngExpiry, setNewIngExpiry] = useState('');

  const [prepDays, setPrepDays] = useState(3);
  const [dietGoal, setDietGoal] = useState('Balanced');
  const [excludeIngredients, setExcludeIngredients] = useState('');
  const [pantryOnly, setPantryOnly] = useState(false);
  const [staplesMode, setStaplesMode] = useState(false);
  const [budgetCap, setBudgetCap] = useState('');

  const [mealPlan, setMealPlan] = usePersistentState('preppro.mealPlan', null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [savedPlans, setSavedPlans] = usePersistentState('preppro.savedPlans', []);
  const [expandedSaved, setExpandedSaved] = useState(null);

  const [shoppingItems, setShoppingItems] = usePersistentState('preppro.shopping', []);
  const [newShopItem, setNewShopItem] = useState('');

  const [currency, setCurrency] = usePersistentState('preppro.currency', 'NGN');
  const [userArea, setUserArea] = usePersistentState('preppro.area', '');
  const [pricing, setPricing] = useState(false);

  const [logs, setLogs] = usePersistentState('preppro.logs', {});
  const [priceBook, setPriceBook] = usePersistentState('preppro.priceBook', {});

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [completedBatchSteps, setCompletedBatchSteps] = useState({});

  const sym = CURRENCIES[currency] || '';
  const fmt = (n) => (Number(n) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

  const expiringItems = ingredients
    .filter((i) => i.status !== 'Out of Stock')
    .map((i) => ({ ...i, dd: daysUntil(i.expiry) }))
    .filter((i) => i.dd !== null && i.dd <= 3)
    .sort((a, b) => a.dd - b.dd);

  // consistency derived
  const todayKey = iso(0);
  const dayActive = (k) => { const l = logs[k]; return !!(l && (l.prepped || l.ate)); };
  const streak = (() => { let s = 0, off = dayActive(iso(0)) ? 0 : -1; while (dayActive(iso(off))) { s++; off--; } return s; })();
  let weeklyActive = 0; for (let i = 0; i < 7; i++) if (dayActive(iso(-i))) weeklyActive++;
  const weeklyPct = Math.round((weeklyActive / 7) * 100);
  const daysLogged = Object.values(logs).filter((l) => l && (l.prepped || l.ate)).length;
  const heatDays = []; for (let i = 34; i >= 0; i--) heatDays.push(iso(-i));
  const cellClass = (k) => { const l = logs[k] || {}; if (l.prepped && l.ate) return 'bg-emerald-600'; if (l.ate) return 'bg-emerald-400'; if (l.prepped) return 'bg-teal-300'; return 'bg-slate-100'; };
  const toggleToday = (field) => setLogs((p) => { const l = p[todayKey] || {}; return { ...p, [todayKey]: { ...l, [field]: !l[field] } }; });
  const toggleDayAte = (k) => setLogs((p) => { const l = p[k] || {}; return { ...p, [k]: { ...l, ate: !l.ate } }; });

  // price book
  const nameKey = (n) => n.trim().toLowerCase();
  const lastPrice = (name) => { const b = priceBook[nameKey(name)]; return b && b.history.length ? b.history[b.history.length - 1].price : null; };
  const logPrice = (name, priceStr) => {
    const p = parseFloat(priceStr); if (isNaN(p) || p <= 0) return;
    const key = nameKey(name);
    setPriceBook((prev) => { const entry = prev[key] || { name: name.trim(), history: [] }; return { ...prev, [key]: { name: entry.name, history: [...entry.history, { date: iso(0), price: p, store: userArea.trim() }] } }; });
  };
  const removePriceEntry = (key) => setPriceBook((prev) => { const c = { ...prev }; delete c[key]; return c; });

  // inventory
  const handleAddIngredient = (e) => {
    e?.preventDefault?.();
    if (!newIngName.trim()) return;
    setIngredients([{ id: Date.now().toString(), name: newIngName.trim(), category: newIngCategory, quantity: newIngQuantity.trim() || 'Some', status: newIngStatus, expiry: newIngExpiry || '' }, ...ingredients]);
    setNewIngName(''); setNewIngQuantity(''); setNewIngExpiry('');
  };
  const handleRemoveIngredient = (id) => setIngredients(ingredients.filter((i) => i.id !== id));
  const handleUpdateStatus = (id, status) => setIngredients(ingredients.map((i) => (i.id === id ? { ...i, status } : i)));
  const handleLoadPresets = () => { if (safeConfirm('Reset current kitchen items to the initial quick-start kit?')) setIngredients(INITIAL_INGREDIENTS); };
  const handleClearAllIngredients = () => { if (safeConfirm('Clear all items in your kitchen inventory?')) setIngredients([]); };

  const handleGenerateMealPrepPlan = async () => {
    setLoading(true); setError(null);
    const availableList = ingredients.filter((ing) => ing.status !== 'Out of Stock').map((ing) => `${ing.name} (${ing.quantity}) [${ing.category}]`).join(', ');
    const expiringNames = expiringItems.map((i) => i.name);
    const constraints = [];
    if (pantryOnly) constraints.push('STRICT PANTRY-ONLY: use ONLY the available ingredients listed plus basic essentials (salt, pepper, cooking oil, water). Do NOT suggest buying anything. Every recipe\'s "ingredientsMissing" MUST be [] and the top-level "shoppingList" MUST be [].');
    if (staplesMode) constraints.push('STAPLES MODE: build the plan around cheap, shelf-stable basics (rice, beans, lentils, pasta, eggs, oats, canned vegetables). Keep it affordable and filling.');
    if (budgetCap && parseFloat(budgetCap) > 0) constraints.push(`BUDGET CAP: keep any suggested shopping within a total of ${sym}${budgetCap}. Prefer cheaper ingredients and mention the rough total in the summary.`);
    if (expiringNames.length) constraints.push(`USE FIRST (expiring soon): prioritize using these before anything else: ${expiringNames.join(', ')}.`);

    const systemPrompt = `You are an elite meal prep chef and nutritionist.
Design a structured, unified batch meal preparation plan from the ingredients provided.
Optimize kitchen time with batch-cooking steps.
Do not assume ingredients that aren't listed, except common pantry essentials (water, salt, pepper, basic oil). If something is missing that would make a meal great, list it in ingredientsMissing and shoppingList - UNLESS a pantry-only constraint says otherwise.
For each recipe include 1-3 practical swaps in "substitutions" (e.g. "No Greek yogurt? Use milk + lemon").
Honor every CONSTRAINT exactly.

Respond with ONLY raw, valid JSON - no markdown, no fences - matching:
{"planTitle":"string","summary":"string","prepTimeTotal":"string","recipes":[{"id":"string","name":"string","portions":number,"prepTime":"string","cookTime":"string","ingredientsUsed":["string"],"ingredientsMissing":["string"],"substitutions":["string"],"instructions":["string"],"macros":{"calories":"string","protein":"string","carbs":"string","fat":"string"}}],"prepStepsBatch":[{"stepNumber":number,"instruction":"string","estimatedTime":"string"}],"shoppingList":["string"]}`;

    const userQuery = `Create a meal prep plan for ${prepDays} days matching the goal: "${dietGoal}".
Available ingredients: ${availableList || 'None (suggest a basic emergency pantry meal prep).'}
Exclude / avoid (allergies): ${excludeIngredients || 'None'}.
${constraints.length ? 'CONSTRAINTS:\n- ' + constraints.join('\n- ') : 'No extra constraints.'}`;

    try {
      const data = await callAIWithRetry({ max_tokens: 4000, system: systemPrompt, messages: [{ role: 'user', content: userQuery }] });
      const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
      const jsonPlan = extractJson(text);
      setMealPlan(jsonPlan); setCompletedBatchSteps({});
      if (Array.isArray(jsonPlan.shoppingList) && jsonPlan.shoppingList.length > 0) {
        const formatted = jsonPlan.shoppingList.map((item) => ({ id: Math.random().toString(), name: item, checked: false, price: '' }));
        setShoppingItems((prev) => { const cur = prev.map((p) => p.name.toLowerCase()); return [...prev, ...formatted.filter((f) => !cur.includes(f.name.toLowerCase()))]; });
      }
    } catch (err) { console.error(err); setError('Could not generate a prep plan. Check your connection and try again.'); }
    finally { setLoading(false); }
  };

  const handleSavePlanToHistory = () => {
    if (!mealPlan) return;
    setSavedPlans([{ ...mealPlan, id: Date.now().toString(), savedAt: new Date().toLocaleDateString(), dietGoal, prepDays }, ...savedPlans]);
    setLogs((prev) => ({ ...prev, [iso(0)]: { ...(prev[iso(0)] || {}), prepped: true } }));
    setActiveTab('saved');
  };
  const handleRemoveSavedPlan = (planId) => setSavedPlans(savedPlans.filter((p) => p.id !== planId));
  const toggleBatchStep = (index) => setCompletedBatchSteps((prev) => ({ ...prev, [index]: !prev[index] }));

  // shopping
  const handleAddShoppingItem = (e) => { e?.preventDefault?.(); if (!newShopItem.trim()) return; setShoppingItems([...shoppingItems, { id: Date.now().toString(), name: newShopItem.trim(), checked: false, price: '' }]); setNewShopItem(''); };
  const toggleShopItem = (id) => setShoppingItems(shoppingItems.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)));
  const removeShopItem = (id) => setShoppingItems(shoppingItems.filter((i) => i.id !== id));
  const setShopItemPrice = (id, price) => setShoppingItems(shoppingItems.map((i) => (i.id === id ? { ...i, price } : i)));
  const clearCheckedShoppingItems = () => setShoppingItems(shoppingItems.filter((i) => !i.checked));
  const addCheckedToInventory = () => {
    const itemsToAdd = shoppingItems.filter((i) => i.checked);
    if (itemsToAdd.length === 0) return;
    itemsToAdd.forEach((i) => { if (parseFloat(i.price) > 0) logPrice(i.name, i.price); });
    const formatted = itemsToAdd.map((item) => ({ id: Date.now().toString() + Math.random(), name: item.name, category: 'Pantry & Oils', quantity: '1 unit', status: 'In Stock', expiry: '' }));
    setIngredients([...formatted, ...ingredients]);
    setShoppingItems(shoppingItems.filter((i) => !i.checked));
  };
  const mapsLink = (q) => { const where = userArea.trim() ? ` near ${userArea.trim()}` : ' near me'; return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + where)}`; };

  const listTotal = shoppingItems.reduce((s, i) => s + (parseFloat(i.price) || 0), 0);
  const remainingTotal = shoppingItems.filter((i) => !i.checked).reduce((s, i) => s + (parseFloat(i.price) || 0), 0);

  const handleEstimatePrices = async () => {
    if (shoppingItems.length === 0) return;
    setPricing(true);
    const names = shoppingItems.map((i) => i.name);
    const system = `You estimate typical current grocery prices. Respond with ONLY raw JSON, no fences:
{"prices":[{"name":"string","price":number}]}
Approximate single-unit price in ${currency}${userArea.trim() ? ' for ' + userArea.trim() : ''} for each item. Numbers only.`;
    try {
      const data = await callAIWithRetry({ max_tokens: 1500, system, messages: [{ role: 'user', content: `Items: ${names.join(', ')}` }] });
      const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
      const parsed = extractJson(text); const map = {};
      (parsed.prices || []).forEach((p) => { if (p && p.name != null) map[String(p.name).toLowerCase()] = p.price; });
      setShoppingItems((prev) => prev.map((i) => { const v = map[i.name.toLowerCase()]; return v != null && !i.price ? { ...i, price: String(v) } : i; }));
    } catch (err) { console.error(err); } finally { setPricing(false); }
  };

  const grouped = CATEGORIES.map((cat) => ({ cat, items: ingredients.filter((i) => i.category === cat) })).filter((g) => g.items.length > 0);

  const navItems = [
    { id: 'home', label: 'Overview', icon: Home, badge: null },
    { id: 'kitchen', label: 'My Kitchen Inventory', icon: Layers, badge: ingredients.length, badgeStyle: 'bg-slate-100 text-slate-600' },
    { id: 'planner', label: 'AI Prep Assistant', icon: Sparkles, badge: mealPlan ? 'Active' : null, badgeStyle: 'bg-emerald-600 text-white' },
    { id: 'saved', label: 'Saved Plans & Logs', icon: Calendar, badge: savedPlans.length, badgeStyle: 'bg-slate-100 text-slate-600' },
    { id: 'shopping', label: 'Smart Shopping List', icon: ShoppingCart, badge: shoppingItems.filter((i) => !i.checked).length, badgeStyle: 'bg-orange-100 text-orange-700' },
    { id: 'prices', label: 'Price Book', icon: Tag, badge: Object.keys(priceBook).length, badgeStyle: 'bg-slate-100 text-slate-600' },
    { id: 'consistency', label: 'My Consistency', icon: Activity, badge: streak > 0 ? `${streak}d` : null, badgeStyle: 'bg-emerald-600 text-white' },
  ];

  const slides = [
    { id: 1, title: 'Cook once, eat all week', subtitle: 'Batch-prep plans built from what is already in your kitchen, with zero waste.', cta: 'Plan my week', tab: 'planner', Icon: Sparkles, bg: 'from-emerald-600 to-teal-700' },
    { id: 2, title: 'Use it before you lose it', subtitle: 'Track use-by dates and the planner cooks soon-to-expire food first.', cta: 'Check my kitchen', tab: 'kitchen', Icon: Flame, bg: 'from-amber-500 to-orange-600' },
    { id: 3, title: 'Always know a good deal', subtitle: 'Log prices over time and spot the moment a staple gets cheaper.', cta: 'Open price book', tab: 'prices', Icon: Tag, bg: 'from-cyan-600 to-blue-700' },
    { id: 4, title: 'Build the habit, gently', subtitle: 'A quiet streak and a 5-week heatmap keep your prep consistent.', cta: 'See my streak', tab: 'consistency', Icon: Activity, bg: 'from-teal-600 to-emerald-700' },
  ];

  const goto = (id) => { setActiveTab(id); setDrawerOpen(false); };

  const ExpiryChip = ({ date }) => {
    const dd = daysUntil(date); if (dd === null) return null;
    const tone = dd <= 0 ? 'bg-rose-50 text-rose-600' : dd <= 3 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500';
    const label = dd < 0 ? 'Expired' : dd === 0 ? 'Use today' : `${dd}d left`;
    return <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${tone}`}>{label}</span>;
  };
  const chip = (on) => `flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-all ${on ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;

  const stats = [
    { label: 'Kitchen items', value: ingredients.length, tab: 'kitchen', Icon: Layers },
    { label: 'Use soon', value: expiringItems.length, tab: 'kitchen', Icon: Flame },
    { label: 'Day streak', value: streak, tab: 'consistency', Icon: Activity },
    { label: 'Shopping total', value: `${sym}${fmt(remainingTotal)}`, tab: 'shopping', Icon: ShoppingCart },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      <header className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 text-white shadow-lg sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8 flex justify-between items-center">
          <div className="flex items-center space-x-2 sm:space-x-3">
            <button onClick={() => setDrawerOpen(true)} className="lg:hidden p-2 -ml-1 rounded-lg hover:bg-white/10 transition-colors" aria-label="Open menu"><Menu className="h-6 w-6" /></button>
            <div className="bg-white/20 p-2 rounded-xl backdrop-blur-md hidden sm:block"><ChefHat className="h-7 w-7 text-white" /></div>
            <div>
              <h1 className="text-lg sm:text-2xl font-black tracking-tight flex items-center gap-2">PrepPro <span className="text-[10px] sm:text-xs bg-emerald-400 text-slate-900 px-2 py-0.5 rounded-full font-bold">AI KITCHEN</span></h1>
              <p className="text-xs text-emerald-100 hidden sm:block">Intelligent Zero-Waste Batch Cooking Planner</p>
            </div>
          </div>
            <div className="hidden md:flex items-center space-x-6 text-sm text-emerald-50">
            <div className="text-right"><p className="font-semibold text-white">{streak} day{streak === 1 ? '' : 's'}</p><p className="text-xs text-emerald-100">Prep Streak</p></div>
            <div className="h-8 w-px bg-emerald-500/30" />
            <div className="text-right"><p className="font-semibold text-white">{expiringItems.length} Expiring</p><p className="text-xs text-emerald-100">Use Soon</p></div>
            <div className="h-8 w-px bg-emerald-500/30" />
            <div className="text-right"><p className="font-semibold text-white">{sym}{fmt(remainingTotal)}</p><p className="text-xs text-emerald-100">Shopping Total</p></div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 flex-1 w-full lg:grid lg:grid-cols-12 lg:gap-8 relative">
        {drawerOpen && <div className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden" onClick={() => setDrawerOpen(false)} />}

        <aside aria-hidden={!drawerOpen} className={`fixed lg:static top-0 left-0 h-full lg:h-auto w-72 lg:w-auto z-40 lg:z-auto lg:col-span-3 p-4 lg:p-0 overflow-y-auto bg-slate-50 lg:bg-transparent shadow-xl lg:shadow-none transition-transform duration-300 ${drawerOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <div className="flex items-center justify-between mb-3 lg:hidden">
            <span className="font-black text-slate-900 flex items-center gap-2"><ChefHat className="h-5 w-5 text-emerald-600" /> PrepPro</span>
            <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-200"><X className="h-5 w-5 text-slate-500" /></button>
          </div>
          <div className="flex flex-col space-y-4">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 px-2">Navigation</h2>
              <nav className="space-y-1">
                {navItems.map(({ id, label, icon: Icon, badge, badgeStyle }) => (
                  <button key={id} onClick={() => goto(id)} className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeTab === id ? 'bg-emerald-50 text-emerald-700 shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                    <div className="flex items-center space-x-3"><Icon className={`h-5 w-5 ${activeTab === id ? 'text-emerald-600' : 'text-slate-400'}`} /><span>{label}</span></div>
                    {badge !== null && badge !== 0 && <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${badgeStyle}`}>{badge}</span>}
                  </button>
                ))}
              </nav>
            </div>
            <TipCard />
          </div>
        </aside>

        <section className="lg:col-span-9 min-w-0">
          {/* HOME */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              <Carousel slides={slides} onCta={goto} />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {stats.map((s) => (
                  <button key={s.label} onClick={() => goto(s.tab)} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-left hover:border-emerald-200 hover:shadow-md transition-all">
                    <s.Icon className="h-5 w-5 text-emerald-600 mb-2" />
                    <p className="text-xl font-black text-slate-900 truncate">{s.value}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{s.label}</p>
                  </button>
                ))}
              </div>
              {expiringItems.length > 0 && (
                <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 flex items-start gap-3">
                  <Flame className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0"><p className="font-bold text-amber-800 text-sm">{expiringItems.length} item{expiringItems.length > 1 ? 's' : ''} to use soon</p><p className="text-sm text-amber-700 truncate">{expiringItems.map((i) => i.name).join(', ')}</p></div>
                  <button onClick={() => goto('planner')} className="shrink-0 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg transition-colors">Plan around these</button>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[{ id: 'planner', t: 'Generate a prep plan', d: 'Batch cook from what you have', Icon: Sparkles }, { id: 'shopping', t: 'Smart shopping list', d: 'Prices, totals & nearby stores', Icon: ShoppingCart }, { id: 'prices', t: 'Price book', d: 'Track deals over time', Icon: Tag }, { id: 'consistency', t: 'My consistency', d: 'Streaks & habit heatmap', Icon: Activity }].map((c) => (
                  <button key={c.id} onClick={() => goto(c.id)} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 text-left flex items-center gap-4 hover:border-emerald-200 hover:shadow-md transition-all group">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0"><c.Icon className="h-5 w-5 text-emerald-600" /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-slate-900">{c.t}</p><p className="text-xs text-slate-500">{c.d}</p></div>
                    <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* KITCHEN */}
          {activeTab === 'kitchen' && (
            <div className="space-y-6">
              {expiringItems.length > 0 && (
                <div className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 flex items-start gap-3">
                  <Flame className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0"><p className="font-bold text-amber-800 text-sm">{expiringItems.length} item{expiringItems.length > 1 ? 's' : ''} to use soon</p><p className="text-sm text-amber-700 truncate">{expiringItems.map((i) => i.name).join(', ')}</p></div>
                  <button onClick={() => goto('planner')} className="shrink-0 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg transition-colors">Plan around these</button>
                </div>
              )}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Layers className="h-5 w-5 text-emerald-600" /> Add to Kitchen</h2>
                  <div className="flex items-center gap-2">
                    <button onClick={handleLoadPresets} className="text-xs font-semibold text-slate-500 hover:text-emerald-700 flex items-center gap-1"><RotateCcw className="h-3.5 w-3.5" /> Reset kit</button>
                    <button onClick={handleClearAllIngredients} className="text-xs font-semibold text-slate-500 hover:text-rose-600 flex items-center gap-1"><Eraser className="h-3.5 w-3.5" /> Clear all</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <input value={newIngName} onChange={(e) => setNewIngName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddIngredient()} placeholder="Ingredient name" className="sm:col-span-5 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  <input value={newIngQuantity} onChange={(e) => setNewIngQuantity(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddIngredient()} placeholder="Qty (e.g. 500g)" className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  <input type="date" value={newIngExpiry} onChange={(e) => setNewIngExpiry(e.target.value)} title="Use-by date (optional)" className="sm:col-span-4 px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  <select value={newIngCategory} onChange={(e) => setNewIngCategory(e.target.value)} aria-label="Ingredient category" className="sm:col-span-5 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
                  <select value={newIngStatus} onChange={(e) => setNewIngStatus(e.target.value)} aria-label="Stock status" className="sm:col-span-5 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400">{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                  <button onClick={handleAddIngredient} className="sm:col-span-2 flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-3 py-2.5 transition-colors"><Plus className="h-5 w-5" /> <span className="sm:hidden">Add item</span></button>
                </div>
                <p className="text-[11px] text-slate-500 mt-2 flex items-center gap-1"><Clock className="h-3 w-3" /> Add a use-by date and the planner will cook those items first.</p>
              </div>

              {ingredients.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center"><Utensils className="h-10 w-10 text-slate-300 mx-auto mb-3" /><p className="font-semibold text-slate-700">Your kitchen is empty</p><p className="text-sm text-slate-500 mt-1">Add ingredients above or reset the quick-start kit.</p></div>
              ) : (
                <div className="space-y-5">
                  {grouped.map(({ cat, items }) => (
                    <div key={cat} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                      <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between"><p className="text-sm font-bold text-slate-700">{cat}</p><span className="text-xs text-slate-500 font-semibold">{items.length}</span></div>
                      <ul className="divide-y divide-slate-50">
                        {items.map((item) => (
                          <li key={item.id} className="px-5 py-3 flex items-center gap-3">
                            <div className="flex-1 min-w-0"><p className="font-semibold text-slate-800 truncate">{item.name}</p><div className="flex items-center gap-2 flex-wrap mt-0.5"><p className="text-xs text-slate-500">{item.quantity}</p><ExpiryChip date={item.expiry} /></div></div>
                            <select value={item.status} onChange={(e) => handleUpdateStatus(item.id, e.target.value)} aria-label={`Status for ${item.name}`} className={`text-xs font-semibold rounded-full px-3 py-1 border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-300 ${STATUS_STYLES[item.status]}`}>{STATUSES.map((s) => <option key={s} className="bg-white text-slate-700">{s}</option>)}</select>
                            <button onClick={() => handleRemoveIngredient(item.id)} aria-label={`Remove ${item.name}`} className="text-slate-400 hover:text-rose-500 transition-colors"><Trash2 className="h-4 w-4" /></button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PLANNER */}
          {activeTab === 'planner' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-5"><Sparkles className="h-5 w-5 text-emerald-600" /> AI Prep Assistant</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">Days to prep for</label>
                    <div className="mt-2 flex items-center gap-3">
                      <button onClick={() => setPrepDays((d) => Math.max(1, d - 1))} aria-label="Decrease prep days" className="h-9 w-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold">-</button>
                      <span className="text-2xl font-black text-emerald-700 w-10 text-center" aria-live="polite">{prepDays}</span>
                      <button onClick={() => setPrepDays((d) => Math.min(7, d + 1))} aria-label="Increase prep days" className="h-9 w-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold">+</button>
                      <span className="text-sm text-slate-500">day{prepDays > 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">Avoid / allergies</label>
                    <input value={excludeIngredients} onChange={(e) => setExcludeIngredients(e.target.value)} placeholder="e.g. peanuts, shellfish" className="mt-2 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  </div>
                </div>
                <div className="mt-5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">Goal</label>
                  <div className="mt-2 flex flex-wrap gap-2">{DIET_GOALS.map((g) => (<button key={g} onClick={() => setDietGoal(g)} className={`px-3.5 py-2 rounded-full text-sm font-semibold transition-all ${dietGoal === g ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{g}</button>))}</div>
                </div>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">Constraints</label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button onClick={() => setPantryOnly((v) => !v)} className={chip(pantryOnly)}>{pantryOnly ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />} Use only what I have</button>
                      <button onClick={() => setStaplesMode((v) => !v)} className={chip(staplesMode)}>{staplesMode ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />} Staples mode</button>
                    </div>
                    {pantryOnly && <p className="text-[11px] text-slate-500 mt-2">No shopping suggested - cooks strictly from your in-stock items.</p>}
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wide">Budget cap (optional)</label>
                    <div className="mt-2 flex items-center gap-2"><span className="text-sm font-semibold text-slate-500">{sym}</span><input value={budgetCap} onChange={(e) => setBudgetCap(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="e.g. 5000" className="w-36 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />{budgetCap && <button onClick={() => setBudgetCap('')} className="text-xs text-slate-500 hover:text-rose-600">clear</button>}</div>
                    <p className="text-[11px] text-slate-500 mt-2">Keeps any suggested shopping under this total.</p>
                  </div>
                </div>
                <button onClick={handleGenerateMealPrepPlan} disabled={loading} className="mt-6 w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-all">{loading ? (<><Loader2 className="h-5 w-5 animate-spin" /> Building your batch plan...</>) : (<><Sparkles className="h-5 w-5" /> Generate Meal Prep Plan</>)}</button>
                {error && (<div className="mt-4 flex items-start gap-2 bg-rose-50 text-rose-700 text-sm px-4 py-3 rounded-xl ring-1 ring-rose-100"><AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{error}</span></div>)}
              </div>

              {loading && <PlanSkeleton />}

              {mealPlan && !loading && (
                <div className="space-y-6">
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h3 className="text-xl font-black text-slate-900">{mealPlan.planTitle}</h3><p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">{mealPlan.summary}</p></div>
                      <button onClick={handleSavePlanToHistory} className="shrink-0 flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"><Check className="h-4 w-4" /> Save plan</button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full"><Clock className="h-3.5 w-3.5" /> {mealPlan.prepTimeTotal} total</span>
                      <span className="flex items-center gap-1 bg-teal-50 text-teal-700 px-3 py-1.5 rounded-full"><Utensils className="h-3.5 w-3.5" /> {mealPlan.recipes?.length || 0} recipes</span>
                      <span className="flex items-center gap-1 bg-cyan-50 text-cyan-700 px-3 py-1.5 rounded-full"><Calendar className="h-3.5 w-3.5" /> {prepDays} days {dietGoal}</span>
                      {pantryOnly && <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-full"><PackagePlus className="h-3.5 w-3.5" /> Pantry-only</span>}
                      {staplesMode && <span className="flex items-center gap-1 bg-amber-50 text-amber-700 px-3 py-1.5 rounded-full"><Store className="h-3.5 w-3.5" /> Staples</span>}
                      {budgetCap && <span className="flex items-center gap-1 bg-slate-200 text-slate-700 px-3 py-1.5 rounded-full"><Wallet className="h-3.5 w-3.5" /> Under {sym}{budgetCap}</span>}
                    </div>
                  </div>
                  {mealPlan.prepStepsBatch?.length > 0 && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4"><Flame className="h-5 w-5 text-amber-500" /> Batch Cooking Flow</h3>
                      <ul className="space-y-2">
                        {mealPlan.prepStepsBatch.map((step, idx) => { const done = completedBatchSteps[idx]; return (
                          <li key={idx} onClick={() => toggleBatchStep(idx)} className={`flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all ${done ? 'bg-emerald-50' : 'bg-slate-50 hover:bg-slate-100'}`}>
                            {done ? <CheckSquare className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" /> : <Square className="h-5 w-5 text-slate-400 mt-0.5 shrink-0" />}
                            <div className="flex-1"><p className={`text-sm ${done ? 'line-through text-slate-400' : 'text-slate-700'}`}><span className="font-bold text-slate-900">Step {step.stepNumber}.</span> {step.instruction}</p><p className="text-xs text-slate-500 mt-0.5">{step.estimatedTime}</p></div>
                          </li>); })}
                      </ul>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {mealPlan.recipes?.map((r) => (
                      <button key={r.id} onClick={() => setSelectedRecipe(r)} className="text-left bg-white rounded-2xl shadow-sm border border-slate-100 p-5 hover:border-emerald-200 hover:shadow-md transition-all group">
                        <div className="flex items-start justify-between"><h4 className="font-bold text-slate-900 pr-2">{r.name}</h4><ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" /></div>
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Utensils className="h-3 w-3" /> {r.portions} portions</span>
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {r.prepTime} prep</span>
                          <span className="flex items-center gap-1"><Flame className="h-3 w-3" /> {r.cookTime} cook</span>
                          {r.substitutions?.length > 0 && <span className="flex items-center gap-1 text-emerald-600"><Repeat className="h-3 w-3" /> {r.substitutions.length} swaps</span>}
                        </div>
                        <div className="mt-3 grid grid-cols-4 gap-2 text-center">{['calories', 'protein', 'carbs', 'fat'].map((k) => (<div key={k} className="bg-slate-50 rounded-lg py-1.5"><p className="text-[11px] font-bold text-slate-800">{r.macros?.[k]}</p><p className="text-[10px] text-slate-500 capitalize">{k === 'calories' ? 'kcal' : k}</p></div>))}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!mealPlan && !loading && (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center"><Sparkles className="h-10 w-10 text-slate-300 mx-auto mb-3" /><p className="font-semibold text-slate-700">No plan yet</p><p className="text-sm text-slate-500 mt-1">Set your goal, constraints and days, then generate a batch plan from what's in your kitchen.</p></div>
              )}
            </div>
          )}

          {/* SAVED */}
          {activeTab === 'saved' && (
            <div className="space-y-4">
              {savedPlans.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center"><Calendar className="h-10 w-10 text-slate-300 mx-auto mb-3" /><p className="font-semibold text-slate-700">No saved plans</p><p className="text-sm text-slate-500 mt-1">Generate a plan in the AI Prep Assistant and save it to keep it here.</p></div>
              ) : (
                savedPlans.map((plan) => { const open = expandedSaved === plan.id; return (
                  <div key={plan.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-5 flex items-start justify-between gap-3">
                      <button onClick={() => setExpandedSaved(open ? null : plan.id)} className="text-left flex-1 min-w-0">
                        <div className="flex items-center gap-2">{open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}<h3 className="font-bold text-slate-900 truncate">{plan.planTitle}</h3></div>
                        <div className="mt-1.5 ml-6 flex flex-wrap gap-2 text-xs"><span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">{plan.savedAt}</span><span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">{plan.dietGoal}</span><span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">{plan.prepDays} days</span><span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">{plan.recipes?.length || 0} recipes</span></div>
                      </button>
                      <button onClick={() => handleRemoveSavedPlan(plan.id)} aria-label={`Delete ${plan.planTitle}`} className="text-slate-400 hover:text-rose-500 shrink-0"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    {open && (<div className="px-5 pb-5 pt-0 ml-6 space-y-2 border-t border-slate-50"><p className="text-sm text-slate-500 pt-3">{plan.summary}</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">{plan.recipes?.map((r) => (<button key={r.id} onClick={() => setSelectedRecipe(r)} className="text-left text-sm bg-slate-50 hover:bg-slate-100 rounded-lg px-3 py-2 flex items-center justify-between transition-colors"><span className="font-medium text-slate-700 truncate">{r.name}</span><ChevronRight className="h-4 w-4 text-slate-400 shrink-0" /></button>))}</div></div>)}
                  </div>); })
              )}
            </div>
          )}

          {/* SHOPPING */}
          {activeTab === 'shopping' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 mb-4"><ShoppingCart className="h-5 w-5 text-emerald-600" /> Smart Shopping List</h2>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4"><label className="text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> Currency</label><select value={currency} onChange={(e) => setCurrency(e.target.value)} className="mt-1.5 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-400">{Object.keys(CURRENCIES).map((c) => <option key={c} value={c}>{c} ({CURRENCIES[c]})</option>)}</select></div>
                  <div className="sm:col-span-8"><label className="text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Your area (for prices &amp; nearby stores)</label><input value={userArea} onChange={(e) => setUserArea(e.target.value)} placeholder="e.g. Ile-Ife, Nigeria  -  leave blank to use 'near me'" className="mt-1.5 w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" /></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input value={newShopItem} onChange={(e) => setNewShopItem(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddShoppingItem()} placeholder="Add an item to buy..." className="flex-1 min-w-[180px] px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                  <button onClick={handleAddShoppingItem} aria-label="Add shopping item" className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 py-2.5 transition-colors"><Plus className="h-5 w-5" /></button>
                  <a href={mapsLink('supermarket grocery')} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm font-semibold bg-white text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50 px-4 py-2.5 rounded-xl transition-colors"><Store className="h-4 w-4" /> Find a store</a>
                </div>
              </div>

              <Suspense fallback={<Sk className="h-[340px] w-full" />}><StoreMap area={userArea} height={340} /></Suspense>
              {pricing && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin text-emerald-600" /> Estimating prices...</div>
                  {[0, 1, 2].map((i) => <Sk key={i} className="h-8 w-full" />)}
                </div>
              )}

              {shoppingItems.length === 0 && !pricing ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center"><ShoppingCart className="h-10 w-10 text-slate-300 mx-auto mb-3" /><p className="font-semibold text-slate-700">Nothing to buy yet</p><p className="text-sm text-slate-500 mt-1">Items the AI suggests land here automatically. Add your own above too.</p></div>
              ) : shoppingItems.length > 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                  <ul className="divide-y divide-slate-100">
                    {shoppingItems.map((item) => {
                      const cur = parseFloat(item.price); const lp = lastPrice(item.name); let deal = null;
                      if (!isNaN(cur) && lp != null) { if (cur < lp * 0.98) deal = <span className="text-xs font-semibold text-emerald-600 flex items-center gap-0.5"><TrendingDown className="h-3.5 w-3.5" /> cheaper than {sym}{fmt(lp)}</span>; else if (cur > lp * 1.02) deal = <span className="text-xs font-semibold text-amber-600 flex items-center gap-0.5"><TrendingUp className="h-3.5 w-3.5" /> up from {sym}{fmt(lp)}</span>; else deal = <span className="text-xs text-slate-500">same as last</span>; }
                      return (
                        <li key={item.id} className="px-4 sm:px-5 py-3">
                          <div className="flex items-center gap-3">
                            <button onClick={() => toggleShopItem(item.id)} aria-label={`Toggle ${item.name}`} className="shrink-0">{item.checked ? <CheckSquare className="h-5 w-5 text-emerald-600" /> : <Square className="h-5 w-5 text-slate-400" />}</button>
                            <span className={`flex-1 text-sm ${item.checked ? 'line-through text-slate-400' : 'text-slate-700'}`}>{item.name}</span>
                            <a href={mapsLink(item.name)} target="_blank" rel="noreferrer" title="Find nearby" className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 shrink-0"><MapPin className="h-4 w-4" /> <span className="hidden sm:inline">Nearby</span></a>
                            <button onClick={() => removeShopItem(item.id)} aria-label={`Remove ${item.name}`} className="text-slate-400 hover:text-rose-500 shrink-0"><Trash2 className="h-4 w-4" /></button>
                          </div>
                          <div className="mt-2 pl-8 flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-400">{sym}</span>
                            <input value={item.price} onChange={(e) => setShopItemPrice(item.id, e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder="0.00" className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                            <button onClick={() => logPrice(item.name, item.price)} disabled={!(parseFloat(item.price) > 0)} title="Log this price" className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:text-slate-400 disabled:cursor-not-allowed"><Tag className="h-3.5 w-3.5" /> Log</button>
                            {deal}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-sm"><span className="text-slate-500">List total</span><span className="font-black text-slate-900">{sym}{fmt(listTotal)}</span></div>
                  <div className="p-4 bg-slate-50/70 border-t border-slate-100 flex flex-wrap gap-2">
                    <button onClick={handleEstimatePrices} disabled={pricing} className="flex items-center gap-1.5 text-sm font-semibold bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60 px-4 py-2 rounded-xl transition-colors">{pricing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wallet className="h-4 w-4" />} Estimate prices (approx)</button>
                    <button onClick={addCheckedToInventory} className="flex items-center gap-1.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition-colors"><PackagePlus className="h-4 w-4" /> Move checked to kitchen</button>
                    <button onClick={clearCheckedShoppingItems} className="flex items-center gap-1.5 text-sm font-semibold bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 px-4 py-2 rounded-xl transition-colors"><Check className="h-4 w-4" /> Clear checked</button>
                  </div>
                  <div className="px-5 pb-4 -mt-1"><p className="text-[11px] text-slate-500 flex items-start gap-1"><Info className="h-3.5 w-3.5 mt-px shrink-0" /> Tap <span className="font-semibold">Log</span> to track a price over time, or move checked items to auto-log what you paid. See trends on the Price Book tab.</p></div>
                </div>
              ) : null}
            </div>
          )}

          {/* PRICE BOOK */}
          {activeTab === 'prices' && (
            <div className="space-y-4">
              {Object.keys(priceBook).length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center"><Tag className="h-10 w-10 text-slate-300 mx-auto mb-3" /><p className="font-semibold text-slate-700">No prices tracked yet</p><p className="text-sm text-slate-500 mt-1">On the Shopping tab, type a price and tap <span className="font-semibold">Log</span> - or move checked items to your kitchen - and they'll be tracked here over time.</p></div>
              ) : (
                Object.entries(priceBook).map(([key, entry]) => {
                  const prices = entry.history.map((h) => h.price); const last = prices[prices.length - 1]; const prev = prices.length > 1 ? prices[prices.length - 2] : null;
                  const lowIdx = prices.indexOf(Math.min(...prices)); const low = prices[lowIdx]; const lowStore = entry.history[lowIdx]?.store;
                  const trendUp = prev != null && last > prev; const trendDown = prev != null && last < prev;
                  return (
                    <div key={key} className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0"><p className="font-bold text-slate-900 truncate capitalize">{entry.name}</p><p className="text-xs text-slate-500">{entry.history.length} record{entry.history.length > 1 ? 's' : ''}</p></div>
                        <Sparkline data={prices} />
                        <button onClick={() => removePriceEntry(key)} className="text-slate-400 hover:text-rose-500 shrink-0"><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="bg-slate-50 rounded-lg py-2"><p className="text-sm font-bold text-slate-800 flex items-center justify-center gap-1">{sym}{fmt(last)}{trendDown && <TrendingDown className="h-3.5 w-3.5 text-emerald-600" />}{trendUp && <TrendingUp className="h-3.5 w-3.5 text-amber-500" />}</p><p className="text-[10px] text-slate-500">latest</p></div>
                        <div className="bg-emerald-50 rounded-lg py-2"><p className="text-sm font-bold text-emerald-800">{sym}{fmt(low)}</p><p className="text-[10px] text-emerald-600 truncate px-1">lowest{lowStore ? ` - ${lowStore}` : ''}</p></div>
                        <div className="bg-slate-50 rounded-lg py-2"><p className="text-sm font-bold text-slate-800">{prev != null ? `${sym}${fmt(prev)}` : '-'}</p><p className="text-[10px] text-slate-500">previous</p></div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* CONSISTENCY */}
          {activeTab === 'consistency' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div><h2 className="text-lg font-bold text-slate-900 flex items-center gap-2"><Activity className="h-5 w-5 text-emerald-600" /> Today</h2><p className="text-sm text-slate-500 mt-1">{streak > 0 ? `${streak}-day streak. Nice - keep it going.` : 'Log a prep or a meal to start your streak. Every day counts.'}</p></div>
                  <div className="text-right"><p className="text-3xl font-black text-emerald-700 leading-none">{streak}</p><p className="text-[11px] text-slate-500 uppercase tracking-wide mt-1">day streak</p></div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button onClick={() => toggleToday('prepped')} className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all ${logs[todayKey]?.prepped ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{logs[todayKey]?.prepped ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />} Prepped today</button>
                  <button onClick={() => toggleToday('ate')} className={`flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all ${logs[todayKey]?.ate ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{logs[todayKey]?.ate ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />} Ate a prep meal</button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center"><p className="text-2xl font-black text-slate-900">{streak}</p><p className="text-[11px] text-slate-500 mt-1">Current streak</p></div>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center"><p className="text-2xl font-black text-slate-900">{weeklyPct}%</p><p className="text-[11px] text-slate-500 mt-1">This week</p></div>
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 text-center"><p className="text-2xl font-black text-slate-900">{daysLogged}</p><p className="text-[11px] text-slate-500 mt-1">Days logged</p></div>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                  <h3 className="text-base font-bold text-slate-900">Last 5 weeks</h3>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500"><span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-100 inline-block" /> none</span><span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-teal-300 inline-block" /> prepped</span><span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-400 inline-block" /> ate</span><span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-600 inline-block" /> both</span></div>
                </div>
                <div className="grid grid-cols-7 gap-1.5">{heatDays.map((k) => (<button key={k} onClick={() => toggleDayAte(k)} title={k} className={`aspect-square rounded ${cellClass(k)} ${k === todayKey ? 'ring-2 ring-emerald-700' : ''} hover:opacity-80 transition`} />))}</div>
                <p className="text-[11px] text-slate-500 mt-3">Tap any day to mark you ate a prepped meal. Use the buttons above to log today's prep.</p>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><ChefHat className="h-4 w-4 text-emerald-500" /> PrepPro AI Kitchen</span>
          <span className="flex items-center gap-1"><Info className="h-3.5 w-3.5" /> Preview runs in-memory - data resets on reload</span>
        </div>
      </footer>

      {selectedRecipe && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setSelectedRecipe(null)} />
          <div className="relative bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-start justify-between">
              <div><h3 className="text-lg font-black text-slate-900">{selectedRecipe.name}</h3><div className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500"><span className="flex items-center gap-1"><Utensils className="h-3 w-3" /> {selectedRecipe.portions} portions</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {selectedRecipe.prepTime} prep</span><span className="flex items-center gap-1"><Flame className="h-3 w-3" /> {selectedRecipe.cookTime} cook</span></div></div>
              <button onClick={() => setSelectedRecipe(null)} className="text-slate-400 hover:text-slate-700 shrink-0"><X className="h-5 w-5" /></button>
            </div>
            <div className="px-6 py-5 space-y-5">
              <div className="grid grid-cols-4 gap-2 text-center">{['calories', 'protein', 'carbs', 'fat'].map((k) => (<div key={k} className="bg-emerald-50 rounded-xl py-2"><p className="text-sm font-bold text-emerald-800">{selectedRecipe.macros?.[k]}</p><p className="text-[10px] text-emerald-600 capitalize">{k === 'calories' ? 'kcal' : k}</p></div>))}</div>
              <div><p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">From your kitchen</p><div className="flex flex-wrap gap-1.5">{selectedRecipe.ingredientsUsed?.map((ing, i) => (<span key={i} className="text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">{ing}</span>))}</div></div>
              {selectedRecipe.ingredientsMissing?.length > 0 && (<div><p className="text-xs font-bold text-amber-600 uppercase tracking-wide mb-2">Worth adding</p><div className="flex flex-wrap gap-1.5">{selectedRecipe.ingredientsMissing.map((ing, i) => (<span key={i} className="text-xs bg-amber-50 text-amber-700 ring-1 ring-amber-200 px-2.5 py-1 rounded-full">{ing}</span>))}</div></div>)}
              {selectedRecipe.substitutions?.length > 0 && (<div><p className="text-xs font-bold text-emerald-700 uppercase tracking-wide mb-2 flex items-center gap-1"><Repeat className="h-3.5 w-3.5" /> Quick swaps</p><ul className="space-y-1.5">{selectedRecipe.substitutions.map((s, i) => (<li key={i} className="text-sm text-slate-600 bg-emerald-50/60 rounded-lg px-3 py-2">{s}</li>))}</ul></div>)}
              <div><p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Method</p><ol className="space-y-2">{selectedRecipe.instructions?.map((step, i) => (<li key={i} className="flex gap-3 text-sm text-slate-700"><span className="shrink-0 h-6 w-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span><span className="pt-0.5">{step}</span></li>))}</ol></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
