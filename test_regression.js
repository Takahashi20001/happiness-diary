// Unit test for regression analysis logic
// Run with: node test_regression.js

// ---- Matrix utilities (copied from app.js) ----
const Matrix = {
  zeros(m, n) {
    return Array.from({ length: m }, () => Array(n).fill(0));
  },
  transpose(A) {
    const m = A.length, n = A[0].length;
    const T = this.zeros(n, m);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++)
        T[j][i] = A[i][j];
    return T;
  },
  multiply(A, B) {
    const m = A.length, n = B[0].length, p = B.length;
    const C = this.zeros(m, n);
    for (let i = 0; i < m; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < p; k++)
          C[i][j] += A[i][k] * B[k][j];
    return C;
  },
  invert(matrix) {
    const n = matrix.length;
    const augmented = matrix.map((row, i) => {
      const newRow = [...row];
      for (let j = 0; j < n; j++) newRow.push(i === j ? 1 : 0);
      return newRow;
    });
    for (let col = 0; col < n; col++) {
      let maxRow = col;
      for (let row = col + 1; row < n; row++) {
        if (Math.abs(augmented[row][col]) > Math.abs(augmented[maxRow][col])) maxRow = row;
      }
      [augmented[col], augmented[maxRow]] = [augmented[maxRow], augmented[col]];
      const pivot = augmented[col][col];
      if (Math.abs(pivot) < 1e-12) throw new Error('Singular');
      for (let j = 0; j < 2 * n; j++) augmented[col][j] /= pivot;
      for (let row = 0; row < n; row++) {
        if (row === col) continue;
        const factor = augmented[row][col];
        for (let j = 0; j < 2 * n; j++) augmented[row][j] -= factor * augmented[col][j];
      }
    }
    return augmented.map(row => row.slice(n));
  }
};

function mean(arr) { return arr.reduce((s, v) => s + v, 0) / arr.length; }
function stdDev(arr) {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1));
}

// ---- Test data ----
const testData = [
  { date: "2026-03-07", happiness: 90, steps: 15000, sleep: 8.5, meal: 5, conversation: 120, exercise: 45 },
  { date: "2026-03-08", happiness: 55, steps: 4000, sleep: 6.5, meal: 3, conversation: 20, exercise: 10 },
  { date: "2026-03-09", happiness: 70, steps: 7000, sleep: 7, meal: 4, conversation: 45, exercise: 20 },
  { date: "2026-03-10", happiness: 45, steps: 3000, sleep: 5, meal: 2, conversation: 10, exercise: 0 },
  { date: "2026-03-11", happiness: 85, steps: 12000, sleep: 8, meal: 5, conversation: 90, exercise: 60 },
  { date: "2026-03-12", happiness: 60, steps: 5000, sleep: 6, meal: 3, conversation: 30, exercise: 0 },
  { date: "2026-03-13", happiness: 75, steps: 8000, sleep: 7.5, meal: 4, conversation: 60, exercise: 30 },
  { date: "2026-03-14", happiness: 40, steps: 2000, sleep: 4.5, meal: 2, conversation: 5, exercise: 0 },
  { date: "2026-03-15", happiness: 80, steps: 10000, sleep: 8, meal: 4, conversation: 75, exercise: 40 },
  { date: "2026-03-16", happiness: 65, steps: 6000, sleep: 7, meal: 3, conversation: 35, exercise: 15 }
];

const VARIABLE_NAMES = ['steps', 'sleep', 'meal', 'conversation', 'exercise'];

// ---- Run regression ----
const n = testData.length;
const k = VARIABLE_NAMES.length;

const X = testData.map(e => [1, e.steps, e.sleep, e.meal, e.conversation, e.exercise]);
const Y = testData.map(e => [e.happiness]);

const Xt = Matrix.transpose(X);
const XtX = Matrix.multiply(Xt, X);
const XtX_inv = Matrix.invert(XtX);
const XtY = Matrix.multiply(Xt, Y);
const beta = Matrix.multiply(XtX_inv, XtY);

const Y_hat = Matrix.multiply(X, beta);
const residuals = Y.map((y, i) => y[0] - Y_hat[i][0]);

const yMean = mean(Y.map(y => y[0]));
const SST = Y.reduce((s, y) => s + (y[0] - yMean) ** 2, 0);
const SSE = residuals.reduce((s, r) => s + r ** 2, 0);
const R2 = 1 - SSE / SST;
const adjR2 = 1 - ((1 - R2) * (n - 1)) / (n - k - 1);
const MSE = SSE / (n - k - 1);

const seBeta = [];
for (let j = 0; j <= k; j++) seBeta.push(Math.sqrt(Math.max(0, MSE * XtX_inv[j][j])));
const tStats = beta.map((b, j) => seBeta[j] > 0 ? b[0] / seBeta[j] : 0);

const yStd = stdDev(Y.map(y => y[0]));
const stdCoefs = [];
for (let j = 0; j < k; j++) {
  const xValues = testData.map(e => e[VARIABLE_NAMES[j]]);
  const xStd = stdDev(xValues);
  stdCoefs.push(yStd > 0 && xStd > 0 ? beta[j + 1][0] * xStd / yStd : 0);
}

// ---- Output results ----
console.log('=== 重回帰分析テスト結果 ===');
console.log('サンプル数:', n);
console.log('R²:', (R2*100).toFixed(1) + '%');
console.log('調整済みR²:', (adjR2*100).toFixed(1) + '%');
console.log('残差標準誤差:', Math.sqrt(MSE).toFixed(4));
console.log('');
console.log('--- 回帰係数 ---');
const labels = ['定数項', '歩数', '睡眠時間', '食事スコア', '会話時間', '運動時間'];
labels.forEach((label, i) => {
  console.log(label + ': beta=' + beta[i][0].toFixed(4) + ', SE=' + seBeta[i].toFixed(4) + ', t=' + tStats[i].toFixed(3));
});
console.log('');
console.log('--- 標準化係数 ---');
VARIABLE_NAMES.forEach((name, i) => {
  console.log(name + ': ' + stdCoefs[i].toFixed(4));
});

// ---- Validation ----
let passed = 0, failed = 0;

function assert(cond, msg) {
  if (cond) { passed++; console.log('PASS: ' + msg); }
  else { failed++; console.log('FAIL: ' + msg); }
}

assert(R2 > 0.8, 'R2 should be high with correlated data (R2 = ' + (R2*100).toFixed(1) + '%)');
assert(R2 <= 1.0, 'R2 should be <= 1.0');
assert(beta.length === k + 1, 'Should have ' + (k+1) + ' coefficients (got ' + beta.length + ')');
assert(stdCoefs.length === k, 'Should have ' + k + ' standardized coefficients');
assert(!isNaN(R2), 'R2 should not be NaN');
assert(!isNaN(adjR2), 'adjR2 should not be NaN');
beta.forEach((b, i) => assert(!isNaN(b[0]), 'beta[' + i + '] should not be NaN'));

const predictions = Y_hat.map(y => y[0]);
predictions.forEach((p, i) => {
  assert(p > 0 && p < 120, 'Prediction ' + i + ' should be reasonable (' + p.toFixed(1) + ')');
});

console.log('\n=== Results: ' + passed + ' passed, ' + failed + ' failed ===');
process.exit(failed > 0 ? 1 : 0);
