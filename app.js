/* ===================================
   感情見える化日記 — Application Logic
   =================================== */

// ==================== Constants ====================
const STORAGE_KEY = 'happiness_diary_data';
const MIN_SAMPLES_FOR_ANALYSIS = 7;
const VARIABLE_NAMES = ['steps', 'sleep', 'meal', 'conversation', 'exercise'];
const VARIABLE_LABELS = {
  steps: '🚶 歩数',
  sleep: '😴 睡眠時間',
  meal: '🍽️ 食事スコア',
  conversation: '💬 会話時間',
  exercise: '💪 運動時間'
};
const VARIABLE_UNITS = {
  steps: '歩',
  sleep: '時間',
  meal: '点',
  conversation: '分',
  exercise: '分'
};

// ==================== State ====================
let entries = [];
let editingDate = null;
let happinessChart = null;
let metricsChart = null;
let coefficientsChart = null;
let scatterCharts = {};

// ==================== Initialization ====================
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  initTabs();
  initForm();
  initStarRating();
  initHappinessSlider();
  renderRecordsList();
  setDefaultDate();
});

function setDefaultDate() {
  const dateInput = document.getElementById('input-date');
  const today = new Date().toISOString().split('T')[0];
  dateInput.value = today;
}

// ==================== Data Persistence ====================
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    entries = raw ? JSON.parse(raw) : [];
    entries.sort((a, b) => a.date.localeCompare(b.date));
  } catch (e) {
    console.error('Failed to load data:', e);
    entries = [];
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (e) {
    console.error('Failed to save data:', e);
    showToast('データの保存に失敗しました');
  }
}

// ==================== Tab Navigation ====================
function initTabs() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.dataset.tab;
      switchTab(tabName);
    });
  });
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
  document.getElementById(`panel-${tabName}`).classList.add('active');

  if (tabName === 'graph') {
    setTimeout(() => renderCharts(), 100);
  }
  if (tabName === 'analysis') {
    updateAnalysisStatus();
  }
}

// ==================== Form ====================
function initForm() {
  const form = document.getElementById('entry-form');
  form.addEventListener('submit', handleFormSubmit);

  document.getElementById('btn-cancel').addEventListener('click', cancelEdit);
}

function handleFormSubmit(e) {
  e.preventDefault();

  const entry = {
    date: document.getElementById('input-date').value,
    happiness: parseInt(document.getElementById('input-happiness').value),
    steps: parseInt(document.getElementById('input-steps').value) || 0,
    sleep: parseFloat(document.getElementById('input-sleep').value) || 0,
    meal: parseInt(document.getElementById('input-meal-value').value) || 3,
    conversation: parseInt(document.getElementById('input-conversation').value) || 0,
    exercise: parseInt(document.getElementById('input-exercise').value) || 0,
    memo: document.getElementById('input-memo').value.trim()
  };

  if (!entry.date) {
    showToast('日付を入力してください');
    return;
  }

  if (editingDate) {
    // Edit existing entry
    const idx = entries.findIndex(e => e.date === editingDate);
    if (idx >= 0) {
      entries[idx] = entry;
    }
    editingDate = null;
    document.getElementById('btn-cancel').style.display = 'none';
    document.getElementById('btn-save').innerHTML = '<span class="btn-icon">💾</span> 保存する';
    showToast('記録を更新しました ✅');
  } else {
    // Check for duplicates
    const existing = entries.findIndex(e => e.date === entry.date);
    if (existing >= 0) {
      if (confirm(`${formatDate(entry.date)} の記録は既にあります。上書きしますか？`)) {
        entries[existing] = entry;
      } else {
        return;
      }
      showToast('記録を上書きしました ✅');
    } else {
      entries.push(entry);
      showToast('記録を保存しました ✅');
    }
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));
  saveData();
  renderRecordsList();
  resetForm();
}

function resetForm() {
  document.getElementById('entry-form').reset();
  document.getElementById('input-happiness').value = 50;
  document.getElementById('happiness-display').textContent = '50';
  setMealRating(3);
  setDefaultDate();
  editingDate = null;
  document.getElementById('btn-cancel').style.display = 'none';
  document.getElementById('btn-save').innerHTML = '<span class="btn-icon">💾</span> 保存する';
}

function editEntry(date) {
  const entry = entries.find(e => e.date === date);
  if (!entry) return;

  editingDate = date;
  document.getElementById('input-date').value = entry.date;
  document.getElementById('input-happiness').value = entry.happiness;
  document.getElementById('happiness-display').textContent = entry.happiness;
  document.getElementById('input-steps').value = entry.steps;
  document.getElementById('input-sleep').value = entry.sleep;
  document.getElementById('input-conversation').value = entry.conversation;
  document.getElementById('input-exercise').value = entry.exercise;
  document.getElementById('input-memo').value = entry.memo || '';
  setMealRating(entry.meal);

  document.getElementById('btn-cancel').style.display = 'inline-flex';
  document.getElementById('btn-save').innerHTML = '<span class="btn-icon">✏️</span> 更新する';

  document.getElementById('entry-form-card').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
  resetForm();
}

function deleteEntry(date) {
  if (!confirm(`${formatDate(date)} の記録を削除しますか？`)) return;
  entries = entries.filter(e => e.date !== date);
  saveData();
  renderRecordsList();
  showToast('記録を削除しました 🗑️');
}

// ==================== Star Rating ====================
function initStarRating() {
  const stars = document.querySelectorAll('#input-meal .star');
  stars.forEach(star => {
    star.addEventListener('click', () => {
      setMealRating(parseInt(star.dataset.value));
    });
  });
  setMealRating(3);
}

function setMealRating(value) {
  document.getElementById('input-meal-value').value = value;
  const stars = document.querySelectorAll('#input-meal .star');
  stars.forEach(star => {
    const sv = parseInt(star.dataset.value);
    star.classList.toggle('active', sv <= value);
  });
}

// ==================== Happiness Slider ====================
function initHappinessSlider() {
  const slider = document.getElementById('input-happiness');
  const display = document.getElementById('happiness-display');
  slider.addEventListener('input', () => {
    display.textContent = slider.value;
  });
}

// ==================== Records List ====================
function renderRecordsList() {
  const list = document.getElementById('records-list');
  const count = document.getElementById('record-count');
  const empty = document.getElementById('empty-state');

  count.textContent = `${entries.length}件`;

  if (entries.length === 0) {
    list.innerHTML = '';
    list.appendChild(createEmptyState());
    return;
  }

  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  list.innerHTML = sorted.map(entry => {
    const hClass = getHappinessClass(entry.happiness);
    return `
      <div class="record-item" data-date="${entry.date}">
        <span class="record-date">${formatDate(entry.date)}</span>
        <span class="record-happiness ${hClass}">${entry.happiness}</span>
        <div class="record-metrics">
          <span class="record-metric">🚶 ${entry.steps.toLocaleString()}歩</span>
          <span class="record-metric">😴 ${entry.sleep}h</span>
          <span class="record-metric">🍽️ ${'★'.repeat(entry.meal)}${'☆'.repeat(5 - entry.meal)}</span>
          <span class="record-metric">💬 ${entry.conversation}分</span>
          <span class="record-metric">💪 ${entry.exercise}分</span>
        </div>
        <div class="record-actions">
          <button class="btn-edit" onclick="editEntry('${entry.date}')" title="編集">✏️</button>
          <button class="btn-delete" onclick="deleteEntry('${entry.date}')" title="削除">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

function createEmptyState() {
  const div = document.createElement('div');
  div.className = 'empty-state';
  div.innerHTML = `
    <span class="empty-icon">📭</span>
    <p>まだ記録がありません</p>
    <p class="empty-sub">上のフォームから今日の記録を始めましょう！</p>
  `;
  return div;
}

// ==================== Charts ====================
function renderCharts() {
  if (entries.length === 0) return;
  renderHappinessChart();
  renderMetricsChart();
  renderScatterCharts();
}

function renderHappinessChart() {
  const ctx = document.getElementById('chart-happiness').getContext('2d');
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const labels = sorted.map(e => formatDateShort(e.date));
  const data = sorted.map(e => e.happiness);

  if (happinessChart) happinessChart.destroy();

  const gradient = ctx.createLinearGradient(0, 0, 0, 350);
  gradient.addColorStop(0, 'rgba(129, 140, 248, 0.4)');
  gradient.addColorStop(1, 'rgba(129, 140, 248, 0.0)');

  happinessChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: '幸福度',
        data,
        borderColor: '#818cf8',
        backgroundColor: gradient,
        fill: true,
        tension: 0.4,
        pointBackgroundColor: data.map(v => {
          if (v >= 80) return '#818cf8';
          if (v >= 60) return '#34d399';
          if (v >= 40) return '#fbbf24';
          return '#f87171';
        }),
        pointRadius: 5,
        pointHoverRadius: 8,
        borderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(17, 24, 39, 0.9)',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(129, 140, 248, 0.3)',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 12,
          callbacks: {
            label: ctx => `幸福度: ${ctx.parsed.y}点`
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
          ticks: { color: '#64748b', font: { size: 12 } }
        },
        x: {
          grid: { color: 'rgba(148, 163, 184, 0.05)' },
          ticks: { color: '#64748b', font: { size: 11 }, maxRotation: 45 }
        }
      }
    }
  });
}

function renderMetricsChart() {
  const ctx = document.getElementById('chart-metrics').getContext('2d');
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const labels = sorted.map(e => formatDateShort(e.date));

  const colors = {
    steps: { border: '#38bdf8', bg: 'rgba(56, 189, 248, 0.1)' },
    sleep: { border: '#a78bfa', bg: 'rgba(167, 139, 250, 0.1)' },
    meal: { border: '#fbbf24', bg: 'rgba(251, 191, 36, 0.1)' },
    conversation: { border: '#34d399', bg: 'rgba(52, 211, 153, 0.1)' },
    exercise: { border: '#f472b6', bg: 'rgba(244, 114, 182, 0.1)' }
  };

  // Normalize data to 0-100 for comparison
  const normalize = (values) => {
    const max = Math.max(...values, 1);
    return values.map(v => (v / max) * 100);
  };

  const checkboxes = document.querySelectorAll('.chart-filter input');
  const visibleMetrics = [];
  checkboxes.forEach(cb => {
    if (cb.checked) visibleMetrics.push(cb.dataset.metric);
  });

  const datasets = visibleMetrics.map(metric => {
    let rawData = sorted.map(e => e[metric]);
    let normalizedData = metric === 'meal' ? rawData.map(v => v * 20) : normalize(rawData);

    return {
      label: VARIABLE_LABELS[metric],
      data: normalizedData,
      borderColor: colors[metric].border,
      backgroundColor: colors[metric].bg,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 6,
      borderWidth: 2
    };
  });

  if (metricsChart) metricsChart.destroy();

  metricsChart = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: { color: '#94a3b8', font: { size: 12 }, usePointStyle: true, padding: 16 }
        },
        tooltip: {
          backgroundColor: 'rgba(17, 24, 39, 0.9)',
          titleColor: '#f1f5f9',
          bodyColor: '#94a3b8',
          borderColor: 'rgba(129, 140, 248, 0.3)',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 12
        }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          title: { display: true, text: '正規化スコア (%)', color: '#64748b' },
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
          ticks: { color: '#64748b' }
        },
        x: {
          grid: { color: 'rgba(148, 163, 184, 0.05)' },
          ticks: { color: '#64748b', maxRotation: 45 }
        }
      }
    }
  });

  // Re-render on filter change
  checkboxes.forEach(cb => {
    cb.onchange = () => renderMetricsChart();
  });
}

function renderScatterCharts() {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const colors = {
    steps: '#38bdf8',
    sleep: '#a78bfa',
    meal: '#fbbf24',
    conversation: '#34d399',
    exercise: '#f472b6'
  };

  VARIABLE_NAMES.forEach(metric => {
    const canvasId = `scatter-${metric}`;
    const ctx = document.getElementById(canvasId).getContext('2d');

    if (scatterCharts[metric]) scatterCharts[metric].destroy();

    const scatterData = sorted.map(e => ({ x: e[metric], y: e.happiness }));

    scatterCharts[metric] = new Chart(ctx, {
      type: 'scatter',
      data: {
        datasets: [{
          label: VARIABLE_LABELS[metric],
          data: scatterData,
          backgroundColor: colors[metric] + '99',
          borderColor: colors[metric],
          pointRadius: 6,
          pointHoverRadius: 9,
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: `${VARIABLE_LABELS[metric]} vs 幸福度`,
            color: '#94a3b8',
            font: { size: 13, weight: '500' },
            padding: 8
          },
          tooltip: {
            backgroundColor: 'rgba(17, 24, 39, 0.9)',
            callbacks: {
              label: ctx => `${VARIABLE_LABELS[metric]}: ${ctx.parsed.x}${VARIABLE_UNITS[metric]}, 幸福度: ${ctx.parsed.y}`
            }
          }
        },
        scales: {
          y: {
            title: { display: true, text: '幸福度', color: '#64748b', font: { size: 11 } },
            min: 0, max: 100,
            grid: { color: 'rgba(148, 163, 184, 0.08)' },
            ticks: { color: '#64748b', font: { size: 10 } }
          },
          x: {
            title: { display: true, text: `${VARIABLE_LABELS[metric]} (${VARIABLE_UNITS[metric]})`, color: '#64748b', font: { size: 11 } },
            grid: { color: 'rgba(148, 163, 184, 0.05)' },
            ticks: { color: '#64748b', font: { size: 10 } }
          }
        }
      }
    });
  });
}

// ==================== Analysis ====================
function updateAnalysisStatus() {
  const countEl = document.getElementById('analysis-data-count');
  const btnAnalyze = document.getElementById('btn-analyze');
  countEl.textContent = entries.length;

  if (entries.length >= MIN_SAMPLES_FOR_ANALYSIS) {
    btnAnalyze.disabled = false;
    btnAnalyze.onclick = runAnalysis;
  } else {
    btnAnalyze.disabled = true;
    document.getElementById('analysis-results').style.display = 'none';
  }
}

// ==================== Multiple Regression Analysis ====================

/**
 * Matrix utilities for regression analysis
 */
const Matrix = {
  // Create m×n matrix of zeros
  zeros(m, n) {
    return Array.from({ length: m }, () => Array(n).fill(0));
  },

  // Transpose
  transpose(A) {
    const m = A.length, n = A[0].length;
    const T = this.zeros(n, m);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++)
        T[j][i] = A[i][j];
    return T;
  },

  // Multiply A × B
  multiply(A, B) {
    const m = A.length, n = B[0].length, p = B.length;
    const C = this.zeros(m, n);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < p; k++)
          C[i][j] += A[i][k] * B[k][j];
    return C;
  },

  // Invert (Gauss-Jordan elimination)
  invert(matrix) {
    const n = matrix.length;
    const augmented = matrix.map((row, i) => {
      const newRow = [...row];
      for (let j = 0; j < n; j++) newRow.push(i === j ? 1 : 0);
      return newRow;
    });

    for (let col = 0; col < n; col++) {
      // Partial pivoting
      let maxRow = col;
      for (let row = col + 1; row < n; row++) {
        if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) {
          maxRow = row;
        }
      }
      [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]];

      const pivot = augmented[col][col];
      if (Math.abs(pivot) < 1e-12) {
        throw new Error('Matrix is singular or near-singular');
      }

      for (let j = 0; j < 2 * n; j++) augmented[col][j] /= pivot;

      for (let row = 0; row < n; row++) {
        if (row === col) continue;
        const factor = augmented[row][col];
        for (let j = 0; j < 2 * n; j++) {
          augmented[row][j] -= factor * augmented[col][j];
        }
      }
    }

    return augmented.map(row => row.slice(n));
  }
};

/**
 * Statistics helper functions
 */
function mean(arr) {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stdDev(arr) {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
}

/**
 * Run multiple regression analysis
 * Y = β₀ + β₁X₁ + β₂X₂ + ... + βₖXₖ + ε
 */
function runAnalysis() {
  if (entries.length < MIN_SAMPLES_FOR_ANALYSIS) return;

  const n = entries.length;
  const k = VARIABLE_NAMES.length;

  // Build X matrix (with intercept column) and Y vector
  const X = [];
  const Y = [];

  entries.forEach(entry => {
    X.push([1, entry.steps, entry.sleep, entry.meal, entry.conversation, entry.exercise]);
    Y.push([entry.happiness]);
  });

  try {
    // β = (XᵀX)⁻¹ XᵀY
    const Xt = Matrix.transpose(X);
    const XtX = Matrix.multiply(Xt, X);
    const XtX_inv = Matrix.invert(XtX);
    const XtY = Matrix.multiply(Xt, Y);
    const beta = Matrix.multiply(XtX_inv, XtY);

    // Predicted values & residuals
    const Y_hat = Matrix.multiply(X, beta);
    const residuals = Y.map((y, i) => y[0] - Y_hat[i][0]);

    // SSR, SSE, SST
    const yMean = mean(Y.map(y => y[0]));
    const SST = Y.reduce((s, y) => s + (y[0] - yMean) ** 2, 0);
    const SSE = residuals.reduce((s, r) => s + r ** 2, 0);
    const SSR = SST - SSE;

    // R² and adjusted R²
    const R2 = SST > 0 ? 1 - SSE / SST : 0;
    const adjR2 = 1 - ((1 - R2) * (n - 1)) / (n - k - 1);

    // Standard error of residuals
    const MSE = SSE / (n - k - 1);
    const seResidual = Math.sqrt(MSE);

    // Standard errors of coefficients
    const seBeta = [];
    for (let j = 0; j <= k; j++) {
      seBeta.push(Math.sqrt(Math.max(0, MSE * XtX_inv[j][j])));
    }

    // t-statistics
    const tStats = beta.map((b, j) => seBeta[j] > 0 ? b[0] / seBeta[j] : 0);

    // Standardized coefficients (for ranking)
    const stdCoefs = [];
    const yStd = stdDev(Y.map(y => y[0]));
    for (let j = 0; j < k; j++) {
      const xValues = entries.map(e => e[VARIABLE_NAMES[j]]);
      const xStd = stdDev(xValues);
      stdCoefs.push(yStd > 0 && xStd > 0 ? beta[j + 1][0] * xStd / yStd : 0);
    }

    // Display results
    displayResults({
      beta: beta.map(b => b[0]),
      seBeta,
      tStats,
      stdCoefs,
      R2,
      adjR2,
      seResidual,
      n,
      k
    });

  } catch (error) {
    console.error('Analysis error:', error);
    showToast('分析中にエラーが発生しました。データを確認してください。');
  }
}

function displayResults(results) {
  document.getElementById('analysis-results').style.display = 'block';

  displayStatsGrid(results);
  displayStatsTable(results);
  displayRanking(results);
  renderCoefficientsChart(results);
  displayAdvice(results);

  document.getElementById('analysis-results').scrollIntoView({ behavior: 'smooth' });
}

function displayStatsGrid(results) {
  const grid = document.getElementById('stats-grid');
  grid.innerHTML = `
    <div class="stat-item">
      <div class="stat-label">決定係数 R²</div>
      <div class="stat-value">${(results.R2 * 100).toFixed(1)}%</div>
    </div>
    <div class="stat-item">
      <div class="stat-label">調整済み R²</div>
      <div class="stat-value">${(results.adjR2 * 100).toFixed(1)}%</div>
    </div>
    <div class="stat-item">
      <div class="stat-label">標準誤差</div>
      <div class="stat-value">${results.seResidual.toFixed(2)}</div>
    </div>
    <div class="stat-item">
      <div class="stat-label">サンプル数</div>
      <div class="stat-value">${results.n}</div>
    </div>
  `;
}

function displayStatsTable(results) {
  const tbody = document.getElementById('stats-table-body');
  const rows = ['定数項', ...VARIABLE_NAMES.map(v => VARIABLE_LABELS[v])];

  tbody.innerHTML = rows.map((label, i) => {
    const beta = results.beta[i];
    const se = results.seBeta[i];
    const t = results.tStats[i];
    const absT = Math.abs(t);

    let sigClass, sigLabel;
    if (absT > 2.5) {
      sigClass = 'significance-high';
      sigLabel = '★★★ 高い';
    } else if (absT > 1.8) {
      sigClass = 'significance-medium';
      sigLabel = '★★ 中程度';
    } else {
      sigClass = 'significance-low';
      sigLabel = '★ 低い';
    }

    return `
      <tr>
        <td>${label}</td>
        <td>${beta.toFixed(4)}</td>
        <td>${se.toFixed(4)}</td>
        <td>${t.toFixed(3)}</td>
        <td><span class="${sigClass}">${sigLabel}</span></td>
      </tr>
    `;
  }).join('');
}

function displayRanking(results) {
  const list = document.getElementById('ranking-list');

  // Create ranking by absolute standardized coefficient
  const ranked = VARIABLE_NAMES.map((name, i) => ({
    name,
    label: VARIABLE_LABELS[name],
    stdCoef: results.stdCoefs[i],
    beta: results.beta[i + 1],
    absStdCoef: Math.abs(results.stdCoefs[i])
  })).sort((a, b) => b.absStdCoef - a.absStdCoef);

  const maxAbsCoef = Math.max(...ranked.map(r => r.absStdCoef), 0.01);

  list.innerHTML = ranked.map((item, i) => {
    const posClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    const barWidth = (item.absStdCoef / maxAbsCoef * 100).toFixed(1);
    const direction = item.stdCoef >= 0 ? '↑ プラス' : '↓ マイナス';
    const dirStyle = item.stdCoef >= 0 ? 'color: var(--success)' : 'color: var(--danger)';

    return `
      <div class="ranking-item">
        <span class="ranking-position ${posClass}">${i + 1}</span>
        <div class="ranking-info">
          <div class="ranking-name">${item.label}</div>
          <div class="ranking-desc" style="${dirStyle}">${direction}の影響</div>
        </div>
        <div class="ranking-bar-container">
          <div class="ranking-bar" style="width: ${barWidth}%"></div>
        </div>
        <span class="ranking-value">${item.stdCoef.toFixed(3)}</span>
      </div>
    `;
  }).join('');
}

function renderCoefficientsChart(results) {
  const ctx = document.getElementById('chart-coefficients').getContext('2d');
  if (coefficientsChart) coefficientsChart.destroy();

  const labels = VARIABLE_NAMES.map(v => VARIABLE_LABELS[v]);
  const data = results.stdCoefs;
  const colors = data.map(v => v >= 0 ? 'rgba(52, 211, 153, 0.8)' : 'rgba(248, 113, 113, 0.8)');
  const borderColors = data.map(v => v >= 0 ? '#34d399' : '#f87171');

  coefficientsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: '標準化回帰係数',
        data,
        backgroundColor: colors,
        borderColor: borderColors,
        borderWidth: 2,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(17, 24, 39, 0.9)',
          callbacks: {
            label: ctx => `標準化係数: ${ctx.parsed.x.toFixed(4)}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(148, 163, 184, 0.08)' },
          ticks: { color: '#64748b' },
          title: { display: true, text: '標準化回帰係数', color: '#64748b' }
        },
        y: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { size: 13, weight: '500' } }
        }
      }
    }
  });
}

function displayAdvice(results) {
  const content = document.getElementById('advice-content');
  const advice = [];

  // Generate advice based on regression results
  const ranked = VARIABLE_NAMES.map((name, i) => ({
    name,
    label: VARIABLE_LABELS[name],
    unit: VARIABLE_UNITS[name],
    beta: results.beta[i + 1],
    stdCoef: results.stdCoefs[i],
    absT: Math.abs(results.tStats[i + 1])
  })).sort((a, b) => Math.abs(b.stdCoef) - Math.abs(a.stdCoef));

  // R² insight
  const r2pct = (results.R2 * 100).toFixed(1);
  if (results.R2 >= 0.7) {
    advice.push({
      icon: '🎯',
      text: `モデルの説明力は<strong>${r2pct}%</strong>と高く、あなたの幸福度は記録した行動で<strong>かなり予測可能</strong>です。`
    });
  } else if (results.R2 >= 0.4) {
    advice.push({
      icon: '📊',
      text: `モデルの説明力は<strong>${r2pct}%</strong>です。記録した行動が幸福度にある程度影響していますが、他の要因も関係しています。`
    });
  } else {
    advice.push({
      icon: '🔍',
      text: `モデルの説明力は<strong>${r2pct}%</strong>とまだ低めです。データが増えると精度が向上します。他の行動も記録してみましょう。`
    });
  }

  // Top positive factor
  const topPositive = ranked.find(r => r.beta > 0 && r.absT > 1.5);
  if (topPositive) {
    const impact = Math.abs(topPositive.beta);
    let desc = '';
    if (topPositive.name === 'steps') {
      desc = `歩数を<strong>1,000歩</strong>増やすと、幸福度が約<strong>${(impact * 1000).toFixed(1)}点</strong>上がる傾向があります。`;
    } else if (topPositive.name === 'sleep') {
      desc = `睡眠時間を<strong>1時間</strong>増やすと、幸福度が約<strong>${impact.toFixed(1)}点</strong>上がる傾向があります。`;
    } else if (topPositive.name === 'meal') {
      desc = `食事スコアが<strong>1点</strong>上がると、幸福度が約<strong>${impact.toFixed(1)}点</strong>上がる傾向があります。`;
    } else if (topPositive.name === 'conversation') {
      desc = `会話時間を<strong>30分</strong>増やすと、幸福度が約<strong>${(impact * 30).toFixed(1)}点</strong>上がる傾向があります。`;
    } else if (topPositive.name === 'exercise') {
      desc = `運動時間を<strong>30分</strong>増やすと、幸福度が約<strong>${(impact * 30).toFixed(1)}点</strong>上がる傾向があります。`;
    }
    advice.push({ icon: '✨', text: `最も幸福度を高める要因は<strong>${topPositive.label}</strong>です。${desc}` });
  }

  // Top negative factor
  const topNegative = ranked.find(r => r.beta < 0 && r.absT > 1.5);
  if (topNegative) {
    advice.push({
      icon: '⚠️',
      text: `<strong>${topNegative.label}</strong>は幸福度にマイナスの影響が見られます。この行動を見直すことで改善の可能性があります。`
    });
  }

  // Data count advice
  if (results.n < 14) {
    advice.push({
      icon: '📈',
      text: `現在<strong>${results.n}件</strong>のデータが蓄積されています。<strong>14件以上</strong>になると、分析の信頼性がさらに向上します。毎日の記録を続けましょう！`
    });
  } else if (results.n < 30) {
    advice.push({
      icon: '📈',
      text: `<strong>${results.n}件</strong>のデータが集まっています！<strong>30件</strong>を達成するとより安定した分析が可能になります。`
    });
  } else {
    advice.push({
      icon: '🏅',
      text: `<strong>${results.n}件</strong>の充実したデータセットです！統計的に信頼性の高い分析結果が得られています。`
    });
  }

  content.innerHTML = advice.map(a => `
    <div class="advice-item">
      <span class="advice-icon">${a.icon}</span>
      <p class="advice-text">${a.text}</p>
    </div>
  `).join('');
}

// ==================== Utilities ====================
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getMonth() + 1}/${d.getDate()} (${['日', '月', '火', '水', '木', '金', '土'][d.getDay()]})`;
}

function formatDateShort(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function getHappinessClass(value) {
  if (value >= 80) return 'happiness-very-high';
  if (value >= 60) return 'happiness-high';
  if (value >= 40) return 'happiness-mid';
  return 'happiness-low';
}

function showToast(message) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}
