import './style.css'
import Chart from 'chart.js/auto'

// --- State Management ---
let transactions = [];
let products = {
  'Leroy Merlyn': [],
  'Wallapop': ['mueble pared', 'pedestal', 'bartop', 'cuerpo entero', 'botonera'],
  'Ebay': ['mueble pared', 'pedestal', 'bartop', 'cuerpo entero', 'botonera'],
  'Ferreteria': []
};

let selectedCategory = null;
let selectedSubproduct = null;

const API_BASE_URL = 'http://127.0.0.1:3000';

// --- DOM Elements ---
const form = document.getElementById('transaction-form');
const transactionList = document.getElementById('transaction-list');
const pickerTrigger = document.getElementById('picker-trigger');
const pickerDropdown = document.getElementById('picker-dropdown');
const selectedProductLabel = document.getElementById('selected-product-label');
const annualStartMonth = document.getElementById('annual-start-month');
const annualStartYear = document.getElementById('annual-start-year');
const annualEndMonth = document.getElementById('annual-end-month');
const annualEndYear = document.getElementById('annual-end-year');
const annualDetailStats = document.getElementById('annual-detail-stats');
const clockDisplay = document.getElementById('real-time-clock');

let currentYear = '2026';
let selectedAnnualStart = '2026-01';
let selectedAnnualEnd = '2026-12';
let historyFilter = { start: null, end: null };

// --- Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
  await loadInitialData();
  
  renderTransactions();
  updateStats();
  initCharts();
  renderPicker();
  populateYearFilter();
  renderCategoryManager();
  initTabs();
  initHistoryFilters();
  initCategoryManagerToggle();
  initClock();
  initQueries();
  initExportPDF();

  // Set default date to current date
  const now = new Date();
  const currentDateValue = now.toISOString().split('T')[0];
  document.getElementById('t-date').value = currentDateValue;

  const currentYearStr = now.getFullYear().toString();
  selectedAnnualStart = `${currentYearStr}-01`;
  selectedAnnualEnd = `${currentYearStr}-12`;
  
  if (annualStartMonth) annualStartMonth.value = '01';
  if (annualEndMonth) annualEndMonth.value = '12';
});

async function loadInitialData() {
  try {
    const [txRes, prodRes] = await Promise.all([
      fetch(`${API_BASE_URL}/api/transactions`),
      fetch(`${API_BASE_URL}/api/products`)
    ]);
    
    if (txRes.ok) transactions = await txRes.json();
    if (prodRes.ok) {
      const pData = await prodRes.json();
      if (Object.keys(pData).length > 0) {
        products = pData;
      }
    }
  } catch (err) {
    // Silent fail if server not running
  }
}

// --- Real-time Clock ---
function initClock() {
  function update() {
    const now = new Date();
    const date = now.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false });
    clockDisplay.textContent = `${date} ${time}`;
  }
  update();
  setInterval(update, 1000);
}

function initTabs() {
  const tabs = document.querySelectorAll('.chart-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Remove active from all tabs and containers
      tabs.forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.chart-container').forEach(c => c.classList.remove('active'));

      // Add active to current
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');

      // Resize only the chart that is now visible after display change
      const activeTab = tab.dataset.tab;
      if (activeTab === 'monthly' && mainChart) mainChart.resize();
      if (activeTab === 'category' && catChart) catChart.resize();
      if (activeTab === 'annual' && annualChart) annualChart.resize();
      if (activeTab === 'sales' && salesChart) salesChart.resize();
    });
  });
}

// --- Panel Maximize/Restore ---
function togglePanelMaximize(tabId, btn) {
  const panel = document.getElementById(tabId);
  const isMaximized = panel.classList.contains('panel-maximized');

  if (isMaximized) {
    // Restore
    panel.classList.remove('panel-maximized');
    if (btn) {
      btn.textContent = '⛶';
      btn.title = 'Maximizar';
      btn.style.display = ''; // Ensure it's visible
    }
    document.body.style.overflow = '';
  } else {
    // Maximize
    panel.classList.add('panel-maximized');
    if (btn) {
      btn.textContent = '✕';
      btn.title = 'Restaurar';
    }
    document.body.style.overflow = 'hidden';
  }

  // Resize charts after transition so they fill the new space
  // We do it once immediately and then after the transition finishes
  const resizeCharts = () => {
    const chartContainer = document.getElementById('tab-charts-container');
    const isChartContainerMaximized = chartContainer && chartContainer.classList.contains('panel-maximized');
    
    const activeTab = document.querySelector('.chart-tab.active')?.dataset.tab;
    const activeChartMap = {
      'monthly': mainChart,
      'category': catChart,
      'annual': annualChart,
      'sales': salesChart
    };

    [mainChart, catChart, annualChart, salesChart].forEach(chart => {
      if (chart) {
        chart.options.maintainAspectRatio = !isChartContainerMaximized;
        // Only update/resize the active chart to prevent shrinking issues on hidden ones
        if (chart === activeChartMap[activeTab]) {
          chart.update();
          chart.resize();
        }
      }
    });
  };

  resizeCharts();
  setTimeout(resizeCharts, 100);
  setTimeout(resizeCharts, 320);
  setTimeout(resizeCharts, 600);
}
window.togglePanelMaximize = togglePanelMaximize;

// Also close maximized panel on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const maximized = document.querySelector('.panel-maximized');
    if (maximized) {
      const btn = maximized.querySelector('.panel-maximize-btn');
      togglePanelMaximize(maximized.id, btn);
    }
  }
});

function initHistoryFilters() {
  const applyBtn = document.getElementById('apply-history-filter');
  const resetBtn = document.getElementById('reset-history-filter');
  const startInput = document.getElementById('filter-start');
  const endInput = document.getElementById('filter-end');

  applyBtn.addEventListener('click', () => {
    historyFilter.start = startInput.value || null;
    historyFilter.end = endInput.value || null;
    renderTransactions();
  });

  resetBtn.addEventListener('click', () => {
    historyFilter.start = null;
    historyFilter.end = null;
    startInput.value = '';
    endInput.value = '';
    renderTransactions();
  });
}

function initCategoryManagerToggle() {
  const btn = document.getElementById('toggle-category-manager');
  const container = document.getElementById('category-manager-container');
  const monthlyStatsContainer = document.getElementById('monthly-net-stats');

  btn.addEventListener('click', () => {
    const isHidden = container.style.display === 'none';
    container.style.display = isHidden ? 'block' : 'none';
    btn.textContent = isHidden ? 'Ocultar Gestor' : 'Mostrar Gestor';
  });
}

function populateYearFilter() {
  const currentYearNum = new Date().getFullYear();

  const tabFilters = document.querySelectorAll('.tab-year-filter');
  tabFilters.forEach(f => f.innerHTML = '<option value="all">Todos</option>');

  if (annualStartYear) annualStartYear.innerHTML = '';
  if (annualEndYear) annualEndYear.innerHTML = '';

  for (let y = currentYearNum; y >= 2015; y--) {
    const opt = document.createElement('option');
    opt.value = y.toString();
    opt.textContent = y.toString();

    tabFilters.forEach(f => {
      const clone = opt.cloneNode(true);
      if (y.toString() === currentYear) clone.selected = true;
      f.appendChild(clone);
    });

    if (annualStartYear) {
      const cloneStart = opt.cloneNode(true);
      if (y.toString() === selectedAnnualStart.split('-')[0]) cloneStart.selected = true;
      annualStartYear.appendChild(cloneStart);
    }
    if (annualEndYear) {
      const cloneEnd = opt.cloneNode(true);
      if (y.toString() === selectedAnnualEnd.split('-')[0]) cloneEnd.selected = true;
      annualEndYear.appendChild(cloneEnd);
    }
  }

  // Add listeners to all tab filters
  tabFilters.forEach(f => {
    f.addEventListener('change', (e) => {
      currentYear = e.target.value;
      // Sync all other tab filters
      tabFilters.forEach(other => {
        if (other !== e.target) other.value = currentYear;
      });
      updateStats();
      updateCharts();
      renderTransactions();
      renderQueryResults();
    });
  });
}

function updateAnnualDateRange() {
  if (annualStartMonth && annualStartYear) {
    selectedAnnualStart = `${annualStartYear.value}-${annualStartMonth.value}`;
  }
  if (annualEndMonth && annualEndYear) {
    selectedAnnualEnd = `${annualEndYear.value}-${annualEndMonth.value}`;
  }
  updateAnnualDetail();
}

if (annualStartMonth) annualStartMonth.addEventListener('change', updateAnnualDateRange);
if (annualStartYear) annualStartYear.addEventListener('change', updateAnnualDateRange);
if (annualEndMonth) annualEndMonth.addEventListener('change', updateAnnualDateRange);
if (annualEndYear) annualEndYear.addEventListener('change', updateAnnualDateRange);

document.getElementById('t-date').addEventListener('change', (e) => {
  // Purely to handle date change if needed later, monthDisplay removed
});

// --- Picker Logic ---
pickerTrigger.addEventListener('click', () => {
  pickerDropdown.classList.toggle('active');
});

function renderPicker() {
  pickerDropdown.innerHTML = '';
  Object.keys(products).forEach(cat => {
    const catDiv = document.createElement('div');
    catDiv.className = 'category-group';

    const catHeader = document.createElement('div');
    catHeader.className = 'category-item';
    catHeader.innerHTML = `<span>${cat}</span> <span style="font-size: 0.7rem; color: var(--text-muted)">▼</span>`;
    catHeader.onclick = () => toggleSubproducts(cat);

    const subList = document.createElement('div');
    subList.id = `sub-${cat.replace(/\s+/g, '-')}`;
    subList.className = 'subcategory-list';
    subList.style.display = 'none';

    products[cat].forEach(sub => {
      const subItem = document.createElement('div');
      subItem.className = 'subcategory-item';
      subItem.innerHTML = `<span>${sub}</span>`;
      subItem.onclick = (e) => selectProduct(cat, sub, e);
      subList.appendChild(subItem);
    });

    catDiv.appendChild(catHeader);
    catDiv.appendChild(subList);
    pickerDropdown.appendChild(catDiv);
  });
}

function toggleSubproducts(cat) {
  const el = document.getElementById(`sub-${cat.replace(/\s+/g, '-')}`);
  el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

window.selectProduct = (cat, sub, e) => {
  e.stopPropagation();
  selectedCategory = cat;
  selectedSubproduct = sub;
  selectedProductLabel.textContent = `${cat}: ${sub}`;
  pickerDropdown.classList.remove('active');
};

async function addSubproduct(cat) {
  const name = await showCustomPrompt(`Nuevo subproducto para ${cat}:`);
  if (name) {
    products[cat].push(name);
    saveProducts();
    renderPicker();
    renderCategoryManager();
  }
}

function removeSubproduct(cat, sub) {
  if (confirm(`¿Eliminar ${sub} de ${cat}?`)) {
    products[cat] = products[cat].filter(s => s !== sub);
    saveProducts();
    renderPicker();
    renderCategoryManager();
  }
}

function removeCategory(cat) {
  if (confirm(`¿Eliminar la categoría completa ${cat} y todos sus productos?`)) {
    delete products[cat];
    saveProducts();
    renderPicker();
    renderCategoryManager();
  }
}

async function addNewCategory() {
  const name = await showCustomPrompt("Nombre de la nueva categoría:");
  if (name && !products[name]) {
    products[name] = [];
    saveProducts();
    renderPicker();
    renderCategoryManager();
  }
}

// --- Custom Prompt Handler ---
function showCustomPrompt(title) {
  return new Promise((resolve) => {
    const modal = document.getElementById('custom-prompt');
    const input = document.getElementById('prompt-input');
    const okBtn = document.getElementById('prompt-ok');
    const cancelBtn = document.getElementById('prompt-cancel');
    const titleEl = document.getElementById('prompt-title');

    titleEl.textContent = title;
    input.value = '';
    modal.style.display = 'flex';
    input.focus();

    const cleanup = () => {
      modal.style.display = 'none';
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      input.onkeydown = null;
    };

    okBtn.onclick = () => {
      const val = input.value.trim();
      cleanup();
      resolve(val || null);
    };

    cancelBtn.onclick = () => {
      cleanup();
      resolve(null);
    };

    input.onkeydown = (e) => {
      if (e.key === 'Enter') okBtn.click();
      if (e.key === 'Escape') cancelBtn.click();
    };
  });
}

function renderCategoryManager() {
  const container = document.getElementById('category-manager-list');
  if (!container) return;
  container.innerHTML = '';

  Object.keys(products).forEach(cat => {
    const card = document.createElement('div');
    card.className = 'glass-card';
    card.style.padding = '1rem';
    card.style.position = 'relative';

    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; border-bottom: 1px solid var(--glass-border); padding-bottom: 0.5rem;">
        <strong style="color: var(--primary)">${cat}</strong>
        <button class="btn btn-ghost" style="padding: 0.2rem 0.4rem; color: var(--danger); font-size: 0.7rem;" onclick="removeCategory('${cat}')">Eliminar</button>
      </div>
      <div id="manager-sub-${cat.replace(/\s+/g, '-')}" style="display: flex; flex-wrap: wrap; gap: 0.5rem; font-size: 0.8rem;">
        ${products[cat].map(sub => `
          <span class="glass-card" style="padding: 0.2rem 0.5rem; display: flex; align-items: center; gap: 0.3rem;">
            ${sub}
            <span style="color: var(--danger); cursor: pointer;" onclick="removeSubproduct('${cat}', '${sub}')">×</span>
          </span>
        `).join('')}
        <button class="btn btn-ghost" style="padding: 0.2rem 0.5rem; font-size: 0.7rem; color: var(--primary);" onclick="addSubproduct('${cat}')">+ Añadir</button>
      </div>
    `;
    container.appendChild(card);
  });

  const addCatBtn = document.createElement('button');
  addCatBtn.className = 'btn btn-ghost';
  addCatBtn.style.height = '100%';
  addCatBtn.style.borderStyle = 'dashed';
  addCatBtn.innerHTML = '+ Nueva Categoría';
  addCatBtn.onclick = addNewCategory;
  container.appendChild(addCatBtn);
}

window.removeCategory = removeCategory;
window.removeSubproduct = removeSubproduct;
window.addNewCategory = addNewCategory;
window.addSubproduct = addSubproduct;

async function saveProducts() {
  try {
    await fetch(`${API_BASE_URL}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(products)
    });
  } catch (err) {
    console.error('Error saving products:', err);
    alert('Error al guardar productos. Asegúrate de que el servidor local esté funcionando.');
  }
}

// --- Transaction CRUD ---
form.onsubmit = async (e) => {
  e.preventDefault();

  const date = document.getElementById('t-date').value;
  const desc = document.getElementById('t-desc').value;
  const income = parseFloat(document.getElementById('t-income').value) || 0;
  const expense = parseFloat(document.getElementById('t-expense').value) || 0;

  if (!selectedCategory || !selectedSubproduct) {
    alert('Por favor selecciona un producto usando el botón "📋"');
    return;
  }

  const transaction = {
    id: Date.now().toString(),
    date,
    description: desc,
    category: selectedCategory,
    subcategory: selectedSubproduct,
    income,
    expense
  };

  transactions.unshift(transaction);
  await saveTransaction(transaction);
  
  renderTransactions();
  updateStats();
  updateCharts();
  renderQueryResults();
  form.reset();
  selectedCategory = null;
  selectedSubproduct = null;
  selectedProductLabel.textContent = '📋';
};

async function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id != id);
  try {
    await fetch(`${API_BASE_URL}/api/transactions/${id}`, { method: 'DELETE' });
  } catch (err) {
    console.error('Error deleting transaction:', err);
  }
  
  renderTransactions();
  updateStats();
  updateCharts();
  renderQueryResults();
}

async function saveTransaction(t) {
  try {
    await fetch(`${API_BASE_URL}/api/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(t)
    });
  } catch (err) {
    console.error('Error saving transaction:', err);
    alert('Error al guardar la transacción. Revisa la conexión con el servidor.');
  }
}

function renderTransactions() {
  transactionList.innerHTML = '';

  // Only show history if a date range filter is applied
  if (!historyFilter.start && !historyFilter.end) {
    const placeholder = document.createElement('tr');
    placeholder.innerHTML = `<td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">
      Selecciona un rango de fechas arriba para consultar el historial de movimientos.
    </td>`;
    transactionList.appendChild(placeholder);
    return;
  }

  let filtered = transactions;

  // 1. Apply specific date range filter
  if (historyFilter.start) {
    filtered = filtered.filter(t => t.date >= historyFilter.start);
  }
  if (historyFilter.end) {
    filtered = filtered.filter(t => t.date <= historyFilter.end);
  }

  filtered.forEach(t => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${t.date}</td>
      <td>${t.description}</td>
      <td><span class="glass-card" style="padding: 0.2rem 0.5rem; font-size: 0.75rem;">${t.category} > ${t.subcategory}</span></td>
      <td class="income">${t.income.toFixed(2)}€</td>
      <td class="expense">${t.expense.toFixed(2)}€</td>
      <td>
        <button class="btn btn-ghost" style="padding: 0.25rem 0.5rem; color: var(--danger)" onclick="deleteTransaction('${t.id}')">Eliminar</button>
      </td>
    `;
    transactionList.appendChild(row);
  });
}

window.deleteTransaction = deleteTransaction;

// --- Stats & Charts ---
function updateStats() {
  const filtered = currentYear === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(currentYear));

  const totalIncome = filtered.reduce((sum, t) => sum + t.income, 0);
  const totalExpense = filtered.reduce((sum, t) => sum + t.expense, 0);
}

// --- Queries Logic ---
function initQueries() {
  const querySelector = document.getElementById('query-selector');
  if (querySelector) {
    querySelector.addEventListener('change', renderQueryResults);
  }
}



function calculateAllQueries(filteredTransactions) {
  const results = {};
  const formatEuro = (num) => `${num.toFixed(2)}€`;
  const getMonthName = (dateStr) => {
    const d = new Date(dateStr + '-01');
    const m = d.toLocaleDateString('es-ES', { month: 'long' });
    const y = d.getFullYear();
    return `${m.charAt(0).toUpperCase() + m.slice(1)} ${y}`;
  };

  if (filteredTransactions.length === 0) return results;

  // 1. Top Products
  const salesMap = {};
  filteredTransactions.forEach(t => {
    if (t.income > 0) {
      const key = t.subcategory;
      if (!salesMap[key]) salesMap[key] = { count: 0, total: 0, category: t.category };
      salesMap[key].count += 1;
      salesMap[key].total += t.income;
    }
  });
  results.top_products = Object.entries(salesMap)
    .sort((a, b) => b[1].count - a[1].count || b[1].total - a[1].total)
    .slice(0, 3)
    .map((item, index) => ({
      index: index + 1,
      category: item[1].category,
      product: item[0],
      count: item[1].count,
      total: formatEuro(item[1].total)
    }));

  // 2. Most Expensive
  const sales = filteredTransactions.filter(t => t.income > 0);
  if (sales.length > 0) {
    const mostExpensive = sales.reduce((max, t) => t.income > max.income ? t : max, sales[0]);
    results.most_expensive = {
      category: mostExpensive.category,
      product: mostExpensive.subcategory,
      date: mostExpensive.date,
      description: mostExpensive.description,
      price: formatEuro(mostExpensive.income)
    };
  }

  // 3. Best/Worst Month
  const monthMap = {};
  filteredTransactions.forEach(t => {
    const month = t.date.substring(0, 7);
    if (!monthMap[month]) monthMap[month] = { income: 0, expense: 0, net: 0 };
    monthMap[month].income += t.income;
    monthMap[month].expense += t.expense;
    monthMap[month].net += (t.income - t.expense);
  });
  const months = Object.entries(monthMap);
  if (months.length > 0) {
    const sorted = months.sort((a, b) => b[1].net - a[1].net);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    results.best_month = { name: getMonthName(best[0]), net: formatEuro(best[1].net), income: formatEuro(best[1].income), expense: formatEuro(best[1].expense) };
    results.worst_month = { name: getMonthName(worst[0]), net: formatEuro(worst[1].net), income: formatEuro(worst[1].income), expense: formatEuro(worst[1].expense) };
  }

  // 4. Best/Worst Category
  const catMap = {};
  filteredTransactions.forEach(t => {
    const cat = t.category;
    if (!catMap[cat]) catMap[cat] = { income: 0, expense: 0, net: 0 };
    catMap[cat].income += t.income;
    catMap[cat].expense += t.expense;
    catMap[cat].net += (t.income - t.expense);
  });
  const categories = Object.entries(catMap);
  if (categories.length > 0) {
    const sorted = categories.sort((a, b) => b[1].net - a[1].net);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    results.best_category = { name: best[0], net: formatEuro(best[1].net), income: formatEuro(best[1].income), expense: formatEuro(best[1].expense) };
    results.worst_category = { name: worst[0], net: formatEuro(worst[1].net), income: formatEuro(worst[1].income), expense: formatEuro(worst[1].expense) };
  }

  return results;
}

function renderQueryResults() {
  const container = document.getElementById('query-results-container');
  const querySelector = document.getElementById('query-selector');
  if (!container || !querySelector) return;

  const queryType = querySelector.value;
  const filtered = currentYear === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(currentYear));

  container.innerHTML = ''; // Clear previous

  if (filtered.length === 0) {
    container.innerHTML = '<div style="color: var(--text-muted); text-align: center; padding: 2rem;">No hay datos en este periodo para analizar.</div>';
    return;
  }

  const allResults = calculateAllQueries(filtered);
  let resultHtml = '';

  switch (queryType) {
    case 'top_products': {
      if (!allResults.top_products || allResults.top_products.length === 0) {
        resultHtml = '<div>No hay ventas registradas.</div>';
      } else {
        resultHtml = allResults.top_products.map((item) => `
          <div class="glass-card" style="padding: 1rem; border-left: 4px solid var(--primary); display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">#${item.index} - ${item.category}</div>
              <div style="font-size: 1.2rem; font-weight: 700;">${item.product}</div>
              <div style="font-size: 0.9rem; color: var(--text-muted); margin-top: 0.25rem;">Veces vendido: <strong style="color: var(--text-base)">${item.count}</strong></div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Total Ingresos</div>
              <div style="font-size: 1.2rem; font-weight: 700; color: var(--success);">${item.total}</div>
            </div>
          </div>
        `).join('');
      }
      break;
    }
    case 'most_expensive': {
      if (!allResults.most_expensive) {
         resultHtml = '<div>No hay ventas registradas.</div>';
      } else {
         const me = allResults.most_expensive;
         resultHtml = `
          <div class="glass-card" style="padding: 1rem; border-left: 4px solid var(--primary); display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">${me.category}</div>
              <div style="font-size: 1.2rem; font-weight: 700;">${me.product}</div>
              <div style="font-size: 0.9rem; color: var(--text-muted); margin-top: 0.25rem;">Fecha: ${me.date} | Desc: ${me.description}</div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Precio de Venta</div>
              <div style="font-size: 1.2rem; font-weight: 700; color: var(--success);">${me.price}</div>
            </div>
          </div>
         `;
      }
      break;
    }
    case 'best_month':
    case 'worst_month': {
      const target = queryType === 'best_month' ? allResults.best_month : allResults.worst_month;
      if (!target) {
         resultHtml = '<div>No hay datos mensuales.</div>';
      } else {
         const isPositive = parseFloat(target.net) >= 0;
         const colorClass = isPositive ? 'var(--success)' : 'var(--danger)';
         const borderColor = isPositive ? 'var(--success)' : 'var(--danger)';
         
         resultHtml = `
          <div class="glass-card" style="padding: 1rem; border-left: 4px solid ${borderColor}; display: flex; justify-content: space-between; align-items: center;">
            <div>
             <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Mes</div>
             <div style="font-size: 1.2rem; font-weight: 700; text-transform: capitalize;">${target.name}</div>
             <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.25rem;">Ingresos: ${target.income} | Gastos: ${target.expense}</div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Beneficio Neto</div>
              <div style="font-size: 1.2rem; font-weight: 700; color: ${colorClass};">${isPositive ? '+' : ''}${target.net}</div>
            </div>
          </div>
         `;
      }
      break;
    }
    case 'best_category':
    case 'worst_category': {
      const target = queryType === 'best_category' ? allResults.best_category : allResults.worst_category;
      if (!target) {
        resultHtml = '<div>No hay categorías con datos.</div>';
      } else {
        const isPositive = parseFloat(target.net) >= 0;
        const colorClass = isPositive ? 'var(--success)' : 'var(--danger)';
        const borderColor = isPositive ? 'var(--success)' : 'var(--danger)';

        resultHtml = `
         <div class="glass-card" style="padding: 1rem; border-left: 4px solid ${borderColor}; display: flex; justify-content: space-between; align-items: center;">
           <div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Categoría</div>
            <div style="font-size: 1.2rem; font-weight: 700;">${target.name}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.25rem;">Ingresos sumados: ${target.income} | Gastos sumados: ${target.expense}</div>
           </div>
           <div style="text-align: right;">
             <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">Beneficio Neto</div>
             <div style="font-size: 1.2rem; font-weight: 700; color: ${colorClass};">${isPositive ? '+' : ''}${target.net}</div>
           </div>
         </div>
        `;
      }
      break;
    }
  }

  container.innerHTML = resultHtml;
}

let mainChart, catChart, annualChart, salesChart;

function initCharts() {
  const ctxMain = document.getElementById('mainChart').getContext('2d');
  const ctxCat = document.getElementById('categoryChart').getContext('2d');
  const ctxAnnual = document.getElementById('annualChart').getContext('2d');
  const ctxSales = document.getElementById('salesChart').getContext('2d');

  mainChart = new Chart(ctxMain, {
    // ... same as before
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      plugins: { 
        legend: { 
          labels: { color: '#ffffff', font: { size: 12, weight: '600' } } 
        } 
      },
      scales: {
        y: { 
          stacked: true,
          grid: { color: 'rgba(255,255,255,0.1)' }, 
          ticks: { color: '#cbd5e1', font: { size: 11 } } 
        },
        x: { 
          stacked: true,
          grid: { 
            display: true, 
            color: 'rgba(255,255,255,0.05)', 
            borderDash: [5, 5],
            drawOnChartArea: true,
            drawTicks: false
          }, 
          ticks: { color: '#cbd5e1', font: { size: 11 } } 
        }
      }
    }
  });

  catChart = new Chart(ctxCat, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 11 } } },
        y: { stacked: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#cbd5e1', font: { size: 11 } } }
      },
      plugins: { 
        legend: { 
          position: 'bottom', 
          labels: { color: '#ffffff', font: { size: 12, weight: '600' } } 
        } 
      }
    }
  });

  annualChart = new Chart(ctxAnnual, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          grid: { color: 'rgba(255,255,255,0.1)' },
          ticks: { color: '#cbd5e1', font: { size: 11 } },
          title: { display: true, text: 'Balance Neto (€)', color: '#ffffff', font: { size: 12, weight: '600' } }
        },
        x: { grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 11 } } }
      }
    }
  });

  salesChart = new Chart(ctxSales, {
    type: 'bar',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      plugins: { 
        legend: { 
          position: 'bottom', 
          labels: { color: '#ffffff', font: { size: 12, weight: '600' } } 
        } 
      },
      scales: {
        x: { stacked: false, grid: { display: false }, ticks: { color: '#cbd5e1', font: { size: 11 } } },
        y: { stacked: false, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: '#cbd5e1', font: { size: 11 } } }
      }
    }
  });

  updateCharts();
}

function updateCharts() {
  const filtered = currentYear === 'all'
    ? transactions
    : transactions.filter(t => t.date.startsWith(currentYear));

  // 1. Process data for Main Chart (Monthly Cash Flow)
  const monthlyData = {};
  filtered.forEach(t => {
    const monthKey = t.date.substring(0, 7); // Get YYYY-MM
    if (!monthlyData[monthKey]) monthlyData[monthKey] = { income: 0, expense: 0 };
    monthlyData[monthKey].income += t.income;
    monthlyData[monthKey].expense += t.expense;
  });

  const sortedMonths = Object.keys(monthlyData).sort();

  mainChart.data.labels = sortedMonths;
  mainChart.data.datasets = [
    {
      label: 'Ingresos',
      data: sortedMonths.map(m => monthlyData[m].income),
      backgroundColor: '#10b981',
      borderRadius: 5
    },
    {
      label: 'Gastos',
      data: sortedMonths.map(m => -monthlyData[m].expense),
      backgroundColor: '#ef4444',
      borderRadius: 5
    }
  ];
  mainChart.update();

  // Populate Monthly Net Stats Cards
  const monthlyStatsContainer = document.getElementById('monthly-net-stats');
  monthlyStatsContainer.innerHTML = sortedMonths.map(m => {
    const net = monthlyData[m].income - monthlyData[m].expense;
    const monthName = new Date(m + '-01').toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
    return `
      <div class="glass-card" style="text-align: center; padding: 0.75rem; border: 1px solid ${net >= 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)'};">
        <label style="font-size: 0.65rem; margin-bottom: 0.25rem;">${monthName}</label>
        <div style="font-size: 1rem; font-weight: 700; color: ${net >= 0 ? 'var(--success)' : 'var(--danger)'}">
          ${net >= 0 ? '+' : ''}${net.toFixed(2)}€
        </div>
      </div>
    `;
  }).join('');

  // 2. Process data for Category Chart (Stacked Bar)
  const categoryTimeData = {};
  const catNames = ['Wallapop', 'Ebay', 'Leroy Merlyn', 'Ferreteria'];
  const catColors = ['#6366f1', '#a855f7', '#ec4899', '#f59e0b', '#10b981'];
  let catLabels = [];

  if (currentYear === 'all') {
    const yearsSet = new Set();
    transactions.forEach(t => yearsSet.add(t.date.substring(0, 4)));
    catLabels = Array.from(yearsSet).sort();

    transactions.forEach(t => {
      if (t.expense > 0) {
        const year = t.date.substring(0, 4);
        if (!categoryTimeData[t.category]) categoryTimeData[t.category] = {};
        categoryTimeData[t.category][year] = (categoryTimeData[t.category][year] || 0) + t.expense;
      }
    });

    catChart.data.labels = catLabels;
    catChart.data.datasets = Object.keys(categoryTimeData).map((cat, idx) => ({
      label: cat,
      data: catLabels.map(y => categoryTimeData[cat][y] || 0),
      backgroundColor: catColors[idx % catColors.length]
    }));
  } else {
    catLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    filtered.forEach(t => {
      if (t.expense > 0) {
        const monthIdx = parseInt(t.date.split('-')[1]) - 1;
        if (!categoryTimeData[t.category]) categoryTimeData[t.category] = new Array(12).fill(0);
        categoryTimeData[t.category][monthIdx] += t.expense;
      }
    });

    catChart.data.labels = catLabels;
    catChart.data.datasets = Object.keys(categoryTimeData).map((cat, idx) => ({
      label: cat,
      data: categoryTimeData[cat],
      backgroundColor: catColors[idx % catColors.length]
    }));
  }
  catChart.update();

  // 4. Process data for Sales Trend Chart (Wallapop/Ebay)
  const salesData = {};
  const monthLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const productColors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4', '#ec4899'];
  let labels = [];

  if (currentYear === 'all') {
    // YEARLY VIEW: X-axis = Years
    const yearsSet = new Set();
    transactions.forEach(t => yearsSet.add(t.date.substring(0, 4)));
    labels = Array.from(yearsSet).sort();

    transactions.forEach(t => {
      if (t.income > 0 && (t.category === 'Wallapop' || t.category === 'Ebay')) {
        const sub = t.subcategory;
        const year = t.date.substring(0, 4);
        if (!salesData[sub]) salesData[sub] = {};
        salesData[sub][year] = (salesData[sub][year] || 0) + t.income;
      }
    });

    salesChart.data.labels = labels;
    salesChart.data.datasets = Object.keys(salesData).map((sub, idx) => ({
      label: sub,
      data: labels.map(y => salesData[sub][y] || 0),
      backgroundColor: productColors[idx % productColors.length],
      borderRadius: 4
    }));
  } else {
    // MONTHLY VIEW: X-axis = Months
    labels = monthLabels;
    filtered.forEach(t => {
      if (t.income > 0 && (t.category === 'Wallapop' || t.category === 'Ebay')) {
        const sub = t.subcategory;
        const monthIdx = parseInt(t.date.split('-')[1]) - 1;
        if (!salesData[sub]) salesData[sub] = new Array(12).fill(0);
        salesData[sub][monthIdx] += t.income;
      }
    });

    salesChart.data.labels = labels;
    salesChart.data.datasets = Object.keys(salesData).map((sub, idx) => ({
      label: sub,
      data: salesData[sub],
      backgroundColor: productColors[idx % productColors.length],
      borderRadius: 4
    }));
  }

  salesChart.update();

  updateAnnualDetail();
}

function updateAnnualDetail() {
  if (!selectedAnnualStart || !selectedAnnualEnd) return;

  const startObj = new Date(selectedAnnualStart + '-01');
  const endObj = new Date(selectedAnnualEnd + '-01');
  
  if (startObj > endObj) return;

  // Generate labels and mapping keys
  const monthLabels = [];
  const mapKeys = [];
  
  let currentObj = new Date(startObj);
  while (currentObj <= endObj) {
    const yStr = currentObj.getFullYear().toString();
    const mStr = (currentObj.getMonth() + 1).toString().padStart(2, '0');
    mapKeys.push(`${yStr}-${mStr}`);
    
    // Create short month and short year, e.g., "Sep 24"
    const monthName = currentObj.toLocaleString('es-ES', { month: 'short' });
    const formattedLabel = `${monthName.charAt(0).toUpperCase() + monthName.slice(1)} ${yStr.slice(2)}`;
    monthLabels.push(formattedLabel);
    
    currentObj.setMonth(currentObj.getMonth() + 1);
  }

  // Calculate Monthly Data
  const monthlyNet = new Array(mapKeys.length).fill(0);
  let income = 0;
  let expense = 0;

  transactions.forEach(t => {
    const tMonthStart = t.date.substring(0, 7);
    const index = mapKeys.indexOf(tMonthStart);
    if (index !== -1) {
      monthlyNet[index] += (t.income - t.expense);
      income += t.income;
      expense += t.expense;
    }
  });

  annualChart.data.labels = monthLabels;
  annualChart.data.datasets = [{
    label: `Balance Neto (${selectedAnnualStart} a ${selectedAnnualEnd})`,
    data: monthlyNet,
    backgroundColor: monthlyNet.map(val => val >= 0 ? '#10b981' : '#ef4444'),
    borderRadius: 5
  }];
  annualChart.update();

  const balance = income - expense;

  annualDetailStats.innerHTML = `
    <div class="glass-card" style="text-align: center; padding: 1rem;">
      <label style="font-size: 0.7rem;">Ingresos Totales</label>
      <div class="income" style="font-size: 1.2rem; font-weight: 700;">+${income.toFixed(2)}€</div>
    </div>
    <div class="glass-card" style="text-align: center; padding: 1rem;">
      <label style="font-size: 0.7rem;">Gastos Totales</label>
      <div class="expense" style="font-size: 1.2rem; font-weight: 700;">-${expense.toFixed(2)}€</div>
    </div>
    <div class="glass-card" style="text-align: center; padding: 1rem;">
      <label style="font-size: 0.7rem;">Neto del Periodo</label>
      <div style="font-size: 1.2rem; font-weight: 700; color: ${balance >= 0 ? 'var(--success)' : 'var(--danger)'}">
        ${balance.toFixed(2)}€
      </div>
    </div>
  `;
}

// --- PDF Export ---
function initExportPDF() {
  const exportBtn = document.getElementById('export-pdf-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportToPDF);
  }
}

async function exportToPDF() {
  const exportBtn = document.getElementById('export-pdf-btn');
  const originalBtnText = exportBtn.innerHTML;
  
  try {
    // Show loading state
    exportBtn.innerHTML = '<span>⏳</span> Generando...';
    exportBtn.disabled = true;

    // --- Visibility Fix Start ---
    // Force all charts to be visible (off-screen) so they have valid dimensions
    document.body.classList.add('pdf-exporting');
    
    // Force each chart to resize and update without animation
    const charts = [mainChart, catChart, salesChart, annualChart];
    charts.forEach(chart => {
      if (chart) {
        chart.options.animation = false;
        chart.resize();
        chart.update('none');
      }
    });
    // --- Visibility Fix End ---

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const primaryColor = [99, 102, 241];
    const textColor = [15, 23, 42];
    const mutedTextColor = [148, 163, 184];

    // Helper to add header
    const addHeader = (title, pageNum) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('Kits-Arcade Gestión', 105, 20, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text(title, 105, 30, { align: 'center' });
      
      doc.setDrawColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.setLineWidth(1);
      doc.line(20, 35, 190, 35);
      
      doc.setFontSize(10);
      doc.setTextColor(mutedTextColor[0], mutedTextColor[1], mutedTextColor[2]);
      doc.text(`Generado el: ${new Date().toLocaleString('es-ES')}`, 20, 10);
      doc.text(`Página ${pageNum}`, 190, 10, { align: 'right' });
    };

    // --- Capture Images while they are visible ---
    const getChartImage = (chart) => {
      if (!chart) return null;
      
      const canvas = chart.ctx.canvas;
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      const ctx = tempCanvas.getContext('2d');
      
      // Fill background so white labels are visible on the PDF
      ctx.fillStyle = '#0f172a'; // Match UI background color (var(--bg-dark))
      ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
      
      // Draw the chart on top of the dark background
      ctx.drawImage(canvas, 0, 0);
      
      return tempCanvas.toDataURL('image/png', 1.0);
    };

    const imgMain = getChartImage(mainChart);
    const imgCat = getChartImage(catChart);
    const imgSales = getChartImage(salesChart);
    const imgAnnual = getChartImage(annualChart);

    // --- Restore Visibility State ---
    document.body.classList.remove('pdf-exporting');
    charts.forEach(chart => {
      if (chart) {
        chart.options.animation = true; // Restore animation
      }
    });
    // Trigger UI resizer once to clean up
    [mainChart, catChart, annualChart, salesChart].forEach(c => c && c.resize());

    // --- Assemble PDF ---
    // Page 1: Monthly Flow & Categories
    addHeader('Análisis de Flujo y Gastos', 1);

    if (imgMain) {
      doc.setFontSize(12);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text('Flujo de Caja Mensual', 20, 45);
      doc.addImage(imgMain, 'PNG', 20, 50, 170, 90);
    }

    if (imgCat) {
      doc.setFontSize(12);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text('Gastos por Categoría', 20, 155);
      doc.addImage(imgCat, 'PNG', 20, 160, 170, 90);
    }

    // Page 2: Sales & Annual Balance
    doc.addPage();
    addHeader('Tendencias de Venta y Balance', 2);

    if (imgSales) {
      doc.setFontSize(12);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text('Tendencia de Ventas (Wallapop / Ebay)', 20, 45);
      doc.addImage(imgSales, 'PNG', 20, 50, 170, 90);
    }

    if (imgAnnual) {
      doc.setFontSize(12);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text('Balance Anual (Detalle Mensual)', 20, 155);
      doc.addImage(imgAnnual, 'PNG', 20, 160, 170, 90);
    }

    // Page 3: Quick Queries (Solicitudes)
    doc.addPage();
    addHeader('Solicitudes y Consultas Rápidas', 3);

    const yearData = currentYear === 'all' ? transactions : transactions.filter(t => t.date.startsWith(currentYear));
    const queries = calculateAllQueries(yearData);

    let queryY = 45;
    doc.setFontSize(14);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text(`Periodo: ${currentYear === 'all' ? 'Toda la historia' : currentYear}`, 20, queryY);
    queryY += 10;

    if (Object.keys(queries).length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(textColor[0], textColor[1], textColor[2]);
      doc.text('No hay datos suficientes para generar consultas en este periodo.', 20, queryY);
    } else {
      // Top Products
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Top 3 Productos Más Vendidos:', 20, queryY);
      queryY += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      if (queries.top_products && queries.top_products.length > 0) {
        queries.top_products.forEach(p => {
          doc.text(`• ${p.product} (${p.category}): ${p.count} ventas | Total: ${p.total}`, 25, queryY);
          queryY += 6;
        });
      } else {
        doc.text('No hay ventas registradas.', 25, queryY);
        queryY += 6;
      }
      queryY += 4;

      // Most Expensive
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Venta Más Cara:', 20, queryY);
      queryY += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      if (queries.most_expensive) {
        const me = queries.most_expensive;
        doc.text(`• ${me.product} (${me.category}): ${me.price}`, 25, queryY);
        queryY += 5;
        doc.setFontSize(8);
        doc.text(`  Fecha: ${me.date} | Desc: ${me.description}`, 25, queryY);
        queryY += 7;
      } else {
        doc.text('No hay ventas registradas.', 25, queryY);
        queryY += 6;
      }
      queryY += 2;

      // Best/Worst Month
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Rendimiento Mensual:', 20, queryY);
      queryY += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      if (queries.best_month) {
        doc.text(`• Mejor Mes: ${queries.best_month.name} | Beneficio: ${queries.best_month.net}`, 25, queryY);
        queryY += 5;
        doc.text(`• Peor Mes: ${queries.worst_month.name} | Beneficio: ${queries.worst_month.net}`, 25, queryY);
        queryY += 8;
      } else {
        doc.text('Datos insuficientes.', 25, queryY);
        queryY += 6;
      }

      // Best/Worst Category
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Rendimiento por Categoría:', 20, queryY);
      queryY += 7;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      if (queries.best_category) {
        doc.text(`• Mejor Categoría: ${queries.best_category.name} | Beneficio: ${queries.best_category.net}`, 25, queryY);
        queryY += 5;
        doc.text(`• Peor Categoría: ${queries.worst_category.name} | Beneficio: ${queries.worst_category.net}`, 25, queryY);
        queryY += 8;
      } else {
        doc.text('Datos insuficientes.', 25, queryY);
        queryY += 6;
      }
    }

    // Page 4+: Transaction History
    doc.addPage();
    addHeader('Historial de Movimientos', 4);

    // Filter transactions same as in history view
    let filtered = transactions;
    if (historyFilter.start) filtered = filtered.filter(t => t.date >= historyFilter.start);
    if (historyFilter.end) filtered = filtered.filter(t => t.date <= historyFilter.end);

    const tableData = filtered.map(t => [
      t.date,
      t.description,
      `${t.category} > ${t.subcategory}`,
      `${t.income.toFixed(2)}€`,
      `${t.expense.toFixed(2)}€`
    ]);

    doc.autoTable({
      startY: 45,
      head: [['Fecha', 'Descripción', 'Producto', 'Entrada', 'Salida']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: primaryColor, textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 247, 251] },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        3: { halign: 'right', textColor: [16, 185, 129] }, // Income
        4: { halign: 'right', textColor: [239, 68, 68] }  // Expense
      }
    });

    doc.save(`Kits_Arcade_Gestion_${new Date().toISOString().split('T')[0]}.pdf`);

  } catch (err) {
    console.error('Error generating PDF:', err);
    alert('Error al generar el PDF. Revisa la consola para más detalles.');
    // Cleanup in case of error
    document.body.classList.remove('pdf-exporting');
  } finally {
    exportBtn.innerHTML = originalBtnText;
    exportBtn.disabled = false;
  }
}
