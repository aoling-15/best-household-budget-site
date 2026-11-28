// Hearth & Ledger — views, routing and every control that does something.
(function () {
  'use strict';

  var store = HL.load();
  var app = document.getElementById('app');
  var monthLabel = document.getElementById('month-label');

  function txInMonth(ym) {
    return store.transactions.filter(function (t) { return t.date.indexOf(ym) === 0; });
  }
  function monthTx() { return txInMonth(store.month); }
  function monthStats(ym) {
    var inc = 0, exp = 0;
    txInMonth(ym).forEach(function (t) {
      if (t.type === 'income') inc += t.amount; else exp += t.amount;
    });
    return { income: inc, expenses: exp, saved: inc - exp };
  }
  function income() { return monthStats(store.month).income; }
  function expenses() { return monthStats(store.month).expenses; }
  function spentByCat() {
    var out = {};
    monthTx().forEach(function (t) {
      if (t.type !== 'expense') return;
      out[t.category] = (out[t.category] || 0) + t.amount;
    });
    return out;
  }
  function save() { HL.save(store); }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ---------- months ----------

  function daysInMonth(ym) {
    var p = ym.split('-');
    return new Date(Number(p[0]), Number(p[1]), 0).getDate();
  }
  function shiftMonth(ym, delta) {
    var p = ym.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function shortMonth(ym) {
    var p = ym.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, 1).toLocaleString('en-US', { month: 'short' });
  }
  function monthRange() {
    var min = null, max = null;
    store.transactions.forEach(function (t) {
      var ym = t.date.slice(0, 7);
      if (min === null || ym < min) min = ym;
      if (max === null || ym > max) max = ym;
    });
    return { min: min || store.month, max: max || store.month };
  }
  function updateMonthButtons() {
    var r = monthRange();
    document.getElementById('prev-month').disabled = store.month <= r.min;
    document.getElementById('next-month').disabled = store.month >= r.max;
  }

  function setMonth(ym) {
    var r = monthRange();
    if (ym < r.min || ym > r.max) return;
    store.month = ym;
    save();
    monthLabel.textContent = HL.monthName(ym);
    render();
  }
  document.getElementById('prev-month').addEventListener('click', function () { setMonth(shiftMonth(store.month, -1)); });
  document.getElementById('next-month').addEventListener('click', function () { setMonth(shiftMonth(store.month, 1)); });

  // ---------- computed lines ----------

  // "▲ $863.35 (+37%) vs Oct" — coloured by whether the move is good, not by its sign.
  function vsLine(cur, prev, goodWhenUp, prevYm) {
    if (!(prev > 0)) return '';
    var m = shortMonth(prevYm);
    var diff = cur - prev;
    if (diff === 0) return '<span class="stat-vs">— same as ' + m + '</span>';
    var good = (diff > 0) === goodWhenUp;
    var pct = Math.round(Math.abs(diff) / prev * 100);
    return '<span class="stat-vs ' + (good ? 'vs-good' : 'vs-bad') + '">' + (diff > 0 ? '▲' : '▼') + ' ' + HL.money(Math.abs(diff)) +
      ' (' + (diff > 0 ? '+' : '−') + pct + '%) vs ' + m + '</span>';
  }

  // "At this pace you'll end the month about $141 under budget."
  // (spent ÷ last transaction day) × days in month, vs the total budget.
  function paceText() {
    var txs = monthTx();
    var exp = expenses();
    if (!txs.length || !(exp > 0)) return '';
    var lastDay = 0;
    txs.forEach(function (t) { var d = Number(t.date.slice(8, 10)); if (d > lastDay) lastDay = d; });
    if (lastDay <= 0) return '';
    var projected = exp / lastDay * daysInMonth(store.month);
    var totalLimit = Object.keys(store.budgets).reduce(function (s, id) { return s + store.budgets[id]; }, 0);
    var diff = totalLimit - projected;
    if (Math.abs(diff) < 1) return 'At this pace you\u2019ll end the month right on budget.';
    if (diff > 0) return 'At this pace you\u2019ll end the month about ' + HL.money0(diff) + ' under budget.';
    return 'At this pace you\u2019ll end the month about ' + HL.money0(-diff) + ' over budget.';
  }

  // "under a month" / "about 2 months" / "about 2½ months" — (target − saved) ÷ this month's saving.
  function monthsText(gap, monthlySaved) {
    if (!(monthlySaved > 0) || gap <= 0) return '';
    var m = gap / monthlySaved;
    if (m < 1) return 'under a month';
    var half = Math.round(m * 2) / 2;
    if (half % 1 === 0.5) return 'about ' + Math.floor(half) + '\u00BD months';
    return 'about ' + half + ' month' + (half === 1 ? '' : 's');
  }

  // ---------- shared bits ----------

  function catChip(catId) {
    var c = HL.categoryById(catId);
    return '<span class="chip" style="--c:' + c.color + '"><span class="chip-ico">' + c.icon + '</span>' + esc(c.name) + '</span>';
  }
  function txRow(t, withActions) {
    var c = HL.categoryById(t.category);
    var sign = t.type === 'income' ? '+' : '−';
    var cls = t.type === 'income' ? 'amt-in' : 'amt-out';
    var actions = withActions === false ? '' :
      '<span class="tx-actions"><button type="button" class="mini" data-edit="' + t.id + '">Edit</button>' +
      '<button type="button" class="mini danger" data-del="' + t.id + '">Delete</button></span>';
    return '<li class="tx" data-id="' + t.id + '">' +
      '<span class="tx-ico" style="--c:' + c.color + '">' + c.icon + '</span>' +
      '<span class="tx-main"><span class="tx-desc">' + esc(t.desc) + '</span>' +
      '<span class="tx-sub">' + HL.fmtDate(t.date) + ' · ' + esc(c.name) + '</span></span>' +
      '<span class="tx-amt ' + cls + '">' + sign + HL.money(t.amount) + '</span>' +
      actions + '</li>';
  }
  function bar(pct, color) {
    var p = Math.max(0, Math.min(100, pct));
    return '<div class="bar"><span style="width:' + p.toFixed(1) + '%;background:' + color + '"></span></div>';
  }

  // ---------- canvas charts (no libraries) ----------

  // Backing store scaled by devicePixelRatio so charts stay sharp on Retina screens.
  function setupCanvas(canvas, cssH) {
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || canvas.width;
    var h = cssH || canvas.height;
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = cssW + 'px';
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: cssW, h: h };
  }

  function drawDonut(canvas, data, centerLabel) {
    // data: [{label, value, color}]
    var s = setupCanvas(canvas);
    var ctx = s.ctx, w = s.w, h = s.h, cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 8;
    ctx.clearRect(0, 0, w, h);
    var total = data.reduce(function (sum, d) { return sum + d.value; }, 0);
    if (total <= 0) { ctx.fillStyle = '#9aa5a0'; ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('No spending yet', cx, cy); return; }
    var a = -Math.PI / 2;
    data.forEach(function (d) {
      var sweep = (d.value / total) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a, a + sweep); ctx.closePath();
      ctx.fillStyle = d.color; ctx.fill();
      a += sweep;
    });
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#22312b'; ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(HL.money(total), cx, cy - 2);
    ctx.fillStyle = '#6b7a73'; ctx.font = '12px system-ui';
    ctx.fillText(centerLabel || 'spent this month', cx, cy + 16);
  }

  function drawBars(canvas, data) {
    // data: [{label, value}] horizontal bars — height worked out first, then drawn to match.
    var rowH = 34, padL = 110, padR = 70, top = 8;
    var cssH = top + data.length * rowH + 6;
    var s = setupCanvas(canvas, cssH);
    var ctx = s.ctx, w = s.w;
    ctx.clearRect(0, 0, w, cssH);
    var max = Math.max.apply(null, data.map(function (d) { return d.value; }).concat([1]));
    data.forEach(function (d, i) {
      var y = top + i * rowH;
      ctx.fillStyle = '#22312b'; ctx.font = '13px system-ui'; ctx.textAlign = 'right';
      ctx.fillText(d.label, padL - 8, y + 15);
      var bw = (w - padL - padR) * (d.value / max);
      ctx.fillStyle = d.color || '#2f6f5e';
      ctx.fillRect(padL, y + 4, Math.max(2, bw), 18);
      ctx.fillStyle = '#5c6b64'; ctx.textAlign = 'left';
      ctx.fillText(HL.money0(d.value), padL + bw + 6, y + 18);
    });
  }

  // ---------- views ----------

  function viewDashboard() {
    var st = monthStats(store.month);
    var inc = st.income, exp = st.expenses, saved = st.saved;
    var rate = inc > 0 ? (saved / inc) * 100 : 0;
    var byCat = spentByCat();
    // The donut shows the money you can still choose about: rent and utilities are fixed, not choices.
    var FLEX_EXCLUDE = { housing: true, utilities: true, income: true };
    var cats = HL.CATEGORIES.filter(function (c) { return !FLEX_EXCLUDE[c.id] && byCat[c.id]; })
      .map(function (c) { return { label: c.name, value: byCat[c.id], color: c.color }; })
      .sort(function (a, b) { return b.value - a.value; });
    var recent = monthTx().slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 6);
    var budgetRows = Object.keys(store.budgets).map(function (id) {
      var spent = byCat[id] || 0, limit = store.budgets[id];
      return { id: id, spent: spent, limit: limit, pct: limit > 0 ? spent / limit * 100 : 0 };
    }).sort(function (a, b) { return b.pct - a.pct; });
    var watchRows = budgetRows.filter(function (b) { return b.pct >= 90; });
    var prevYm = shiftMonth(store.month, -1);
    var prev = monthStats(prevYm);
    var pace = paceText();
    var goalsSorted = store.goals.slice().sort(function (a, b) { return (a.target - a.saved) - (b.target - b.saved); });
    var nextGoal = goalsSorted.filter(function (g) { return g.target - g.saved > 0; })[0] || goalsSorted[0];
    var goalTotal = store.goals.reduce(function (s, g) { return s + g.saved; }, 0);
    var goalTarget = store.goals.reduce(function (s, g) { return s + g.target; }, 0);

    var watchHtml = watchRows.length ? watchRows.map(function (b) {
      var c = HL.categoryById(b.id);
      var left = b.limit - b.spent;
      var over = b.pct > 100;
      var main = over ? HL.money(-left) + ' over' : HL.money(left) + ' left';
      return '<div class="brow"><div class="brow-top"><span>' + esc(c.name) + '</span><span class="' + (over ? 'over' : '') + '">' + main + '</span></div>' +
        bar(b.pct, over ? '#b0483d' : c.color) +
        '<div class="brow-foot"><span>' + b.pct.toFixed(0) + '% of ' + HL.money0(b.limit) + ' limit</span><span>' + HL.money(b.spent) + ' spent</span></div></div>';
    }).join('') : '<p class="fine">Nothing close to its limit — every category has room.</p>';

    var goalHtml = '';
    if (nextGoal) {
      var gpct = nextGoal.target > 0 ? Math.min(100, nextGoal.saved / nextGoal.target * 100) : 0;
      var gleft = Math.max(0, nextGoal.target - nextGoal.saved);
      goalHtml = '<h2 class="sub">Next goal</h2>' +
        '<div class="brow-top"><span>' + esc(nextGoal.name) + '</span><span class="bnum">' + HL.money(nextGoal.saved) + ' <span class="dim">of ' + HL.money0(nextGoal.target) + '</span></span></div>' +
        bar(gpct, '#2f6f5e') +
        '<p class="goal-note">' + esc(nextGoal.note || '') + (gleft > 0 ? ' · ' + HL.money(gleft) + ' to go' : ' · Fully funded') + '</p>' +
        '<p class="more"><a href="#/goals">All goals →</a></p>';
    }

    app.innerHTML =
      '<section class="hero"><div><p class="hero-month">' + HL.monthName(store.month) + '</p>' +
      '<h1>' + HL.money0(saved) + ' kept · ' + rate.toFixed(0) + '% saved</h1>' +
      '<p class="lede">' + HL.money0(inc) + ' in, ' + HL.money0(exp) + ' out, ' + HL.money0(saved) + ' set aside — a ' + rate.toFixed(0) + '% savings rate.</p>' +
      (pace ? '<p class="pace">' + pace + '</p>' : '') + '</div>' +
      '<div class="hero-cta"><a class="btn primary" href="#/transactions/new">+ Add a transaction</a>' +
      '<a class="btn" href="#/budgets">Review budgets</a></div></section>' +
      '<section class="cards">' +
      '<div class="card stat"><span class="stat-label">Income</span><span class="stat-val in">' + HL.money(inc) + '</span><span class="stat-sub">' + monthTx().filter(function (t) { return t.type === 'income'; }).length + ' payments in</span>' + vsLine(inc, prev.income, true, prevYm) + '</div>' +
      '<div class="card stat"><span class="stat-label">Spent</span><span class="stat-val out">' + HL.money(exp) + '</span><span class="stat-sub">' + monthTx().filter(function (t) { return t.type === 'expense'; }).length + ' expenses</span>' + vsLine(exp, prev.expenses, false, prevYm) + '</div>' +
      '<div class="card stat"><span class="stat-label">Set aside</span><span class="stat-val">' + HL.money(saved) + '</span><span class="stat-sub">' + rate.toFixed(0) + '% of income saved</span>' + vsLine(saved, prev.saved, true, prevYm) + '</div>' +
      '<div class="card stat"><span class="stat-label">Goals funded</span><span class="stat-val">' + HL.money(goalTotal) + '</span><span class="stat-sub">of ' + HL.money0(goalTarget) + ' across ' + store.goals.length + ' goals</span></div>' +
      '</section>' +
      '<section class="grid2">' +
      '<div class="card"><h2>Where the flexible money went</h2><canvas id="donut" width="360" height="260" role="img" aria-label="Spending by category"></canvas>' +
      '<ul class="legend">' + cats.map(function (c) {
        return '<li><span class="dot" style="background:' + c.color + '"></span>' + esc(c.label) + ' <strong>' + HL.money(c.value) + '</strong></li>';
      }).join('') + '</ul>' +
      '<p class="fine">Housing ' + HL.money(byCat.housing || 0) + ' and utilities ' + HL.money(byCat.utilities || 0) + ' aren\u2019t here — they\u2019re fixed, not choices.</p></div>' +
      '<div class="card"><h2>Budgets to watch</h2>' + watchHtml +
      '<p class="more"><a href="#/budgets">See all budgets →</a></p>' + goalHtml + '</div>' +
      '</section>' +
      '<section class="card"><h2>Recent transactions</h2><ul class="txlist">' +
      (recent.length ? recent.map(function (t) { return txRow(t, false); }).join('') : '<li class="empty">No transactions this month yet.</li>') +
      '</ul><p class="more"><a href="#/transactions">All transactions →</a></p></section>';
    drawDonut(document.getElementById('donut'), cats, 'flexible spending');
  }

  function viewTransactions(openAdd) {
    var cats = HL.CATEGORIES.filter(function (c) { return c.id !== 'income'; });
    var opts = cats.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('');
    app.innerHTML =
      '<section class="pagehead"><div><h1>Transactions</h1><p class="lede">Every dollar in and out, for ' + HL.monthName(store.month) + '. Add one, fix one, or clear one — it all saves at once.</p></div>' +
      '<button type="button" class="btn primary" id="show-add">+ Add a transaction</button></section>' +
      '<form id="add-form" class="card form hidden" autocomplete="off">' +
      '<h2>New transaction</h2>' +
      '<div class="frow"><label>Date<input type="date" id="f-date" value="' + store.month + '-28" required></label>' +
      '<label>Description<input type="text" id="f-desc" placeholder="e.g. GreenMart weekly shop" required maxlength="80"></label></div>' +
      '<div class="frow"><label>Category<select id="f-cat">' + opts + '</select></label>' +
      '<label>Amount ($)<input type="number" id="f-amount" min="0.01" step="0.01" placeholder="0.00" required></label>' +
      '<label>Type<select id="f-type"><option value="expense">Expense</option><option value="income">Income</option></select></label></div>' +
      '<div class="frow"><button type="submit" class="btn primary">Save transaction</button>' +
      '<button type="button" class="btn" id="cancel-add">Cancel</button></div>' +
      '<p class="form-note" id="add-msg"></p></form>' +
      '<form id="edit-form" class="card form hidden" autocomplete="off"><h2>Edit transaction</h2><input type="hidden" id="e-id">' +
      '<div class="frow"><label>Date<input type="date" id="e-date" required></label>' +
      '<label>Description<input type="text" id="e-desc" required maxlength="80"></label></div>' +
      '<div class="frow"><label>Category<select id="e-cat">' + opts + '</select></label>' +
      '<label>Amount ($)<input type="number" id="e-amount" min="0.01" step="0.01" required></label>' +
      '<label>Type<select id="e-type"><option value="expense">Expense</option><option value="income">Income</option></select></label></div>' +
      '<div class="frow"><button type="submit" class="btn primary">Save changes</button>' +
      '<button type="button" class="btn" id="cancel-edit">Cancel</button></div></form>' +
      '<div class="card"><div class="filterbar">' +
      '<label>Show <select id="filter-cat"><option value="">All categories</option>' + opts + '<option value="income">Income</option></select></label>' +
      '<label>Search <input type="search" id="filter-q" placeholder="Search description…"></label>' +
      '<span class="count" id="tx-count"></span></div>' +
      '<ul class="txlist" id="tx-list"></ul></div>' +
      '<p class="fine center"><button type="button" class="linklike" id="reset-data">Reset to the sample month</button> — restores the Alvarez family’s November figures.</p>';

    var showAdd = document.getElementById('show-add');
    var addForm = document.getElementById('add-form');
    var editForm = document.getElementById('edit-form');
    function openAddForm() {
      addForm.classList.remove('hidden');
      editForm.classList.add('hidden');
      showAdd.classList.add('hidden');
      document.getElementById('f-desc').focus();
    }
    showAdd.addEventListener('click', openAddForm);
    document.getElementById('cancel-add').addEventListener('click', function () { addForm.classList.add('hidden'); showAdd.classList.remove('hidden'); });
    document.getElementById('cancel-edit').addEventListener('click', function () { editForm.classList.add('hidden'); });

    addForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var date = document.getElementById('f-date').value;
      var desc = document.getElementById('f-desc').value.trim();
      var cat = document.getElementById('f-cat').value;
      var amt = parseFloat(document.getElementById('f-amount').value);
      var type = document.getElementById('f-type').value;
      if (!date || !desc || !(amt > 0)) { document.getElementById('add-msg').textContent = 'Fill in a date, a description and an amount above $0.'; return; }
      store.transactions.push({ id: 't' + (store.nextTx++), date: date, desc: desc, category: type === 'income' ? 'income' : cat, amount: Math.round(amt * 100) / 100, type: type });
      save();
      document.getElementById('add-msg').textContent = 'Saved: ' + desc + ' — ' + HL.money(amt) + '.';
      addForm.reset();
      document.getElementById('f-date').value = store.month + '-28';
      renderList();
    });

    editForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = document.getElementById('e-id').value;
      var t = store.transactions.find(function (x) { return x.id === id; });
      if (!t) return;
      t.date = document.getElementById('e-date').value;
      t.desc = document.getElementById('e-desc').value.trim();
      t.category = document.getElementById('e-type').value === 'income' ? 'income' : document.getElementById('e-cat').value;
      t.amount = Math.round(parseFloat(document.getElementById('e-amount').value) * 100) / 100;
      t.type = document.getElementById('e-type').value;
      save();
      editForm.classList.add('hidden');
      renderList();
    });

    document.getElementById('reset-data').addEventListener('click', function () {
      if (window.confirm('Restore the sample November figures? Your changes will be replaced.')) {
        store = HL.reset();
        monthLabel.textContent = HL.monthName(store.month);
        render();
      }
    });

    function renderList() {
      var cat = document.getElementById('filter-cat').value;
      var q = document.getElementById('filter-q').value.trim().toLowerCase();
      var list = monthTx().slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
      if (cat) list = list.filter(function (t) { return t.category === cat; });
      if (q) list = list.filter(function (t) { return t.desc.toLowerCase().indexOf(q) !== -1; });
      document.getElementById('tx-count').textContent = list.length + ' shown · ' + monthTx().length + ' this month';
      document.getElementById('tx-list').innerHTML = list.length ? list.map(txRow).join('') : '<li class="empty">Nothing matches — try another category or search.</li>';
    }
    document.getElementById('filter-cat').addEventListener('change', renderList);
    document.getElementById('filter-q').addEventListener('input', renderList);

    // Assigned, not added: re-rendering the view replaces the handler instead of stacking another one.
    app.onclick = function (e) {
      var del = e.target.closest('[data-del]');
      var ed = e.target.closest('[data-edit]');
      if (del) {
        var id = del.getAttribute('data-del');
        var t = store.transactions.find(function (x) { return x.id === id; });
        if (t && window.confirm('Delete “' + t.desc + '” (' + HL.money(t.amount) + ')?')) {
          store.transactions = store.transactions.filter(function (x) { return x.id !== id; });
          save(); renderList();
        }
      } else if (ed) {
        var t2 = store.transactions.find(function (x) { return x.id === ed.getAttribute('data-edit'); });
        if (!t2) return;
        addForm.classList.add('hidden');
        editForm.classList.remove('hidden');
        document.getElementById('e-id').value = t2.id;
        document.getElementById('e-date').value = t2.date;
        document.getElementById('e-desc').value = t2.desc;
        document.getElementById('e-cat').value = t2.category === 'income' ? 'groceries' : t2.category;
        document.getElementById('e-amount').value = t2.amount;
        document.getElementById('e-type').value = t2.type;
        editForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    renderList();
    if (openAdd) openAddForm();
  }

  function viewBudgets() {
    var byCat = spentByCat();
    var rows = Object.keys(store.budgets).map(function (id) {
      var spent = byCat[id] || 0, limit = store.budgets[id];
      return { id: id, spent: spent, limit: limit, pct: limit > 0 ? spent / limit * 100 : 0 };
    }).sort(function (a, b) { return b.pct - a.pct; });
    var totalLimit = rows.reduce(function (s, r) { return s + r.limit; }, 0);
    var totalSpent = rows.reduce(function (s, r) { return s + r.spent; }, 0);
    var over = rows.filter(function (r) { return r.pct > 100; }).length;

    app.innerHTML =
      '<section class="pagehead"><div><h1>Budgets</h1><p class="lede">A monthly limit for every category. ' + HL.money(totalSpent) + ' of ' + HL.money0(totalLimit) + ' spent' +
      (over ? ' — ' + over + (over === 1 ? ' category is' : ' categories are') + ' over its limit.' : ' — everything inside its limit.') + '</p></div></section>' +
      '<section class="card"><div class="budget-grid">' +
      rows.map(function (b) {
        var c = HL.categoryById(b.id);
        var left = b.limit - b.spent;
        var isOver = b.pct > 100;
        return '<article class="budget-card">' +
          '<div class="brow-top"><span class="bname"><span class="chip-ico" style="--c:' + c.color + '">' + c.icon + '</span>' + esc(c.name) + '</span>' +
          '<span class="bnum">' + HL.money(b.spent) + ' <span class="dim">/ ' + HL.money0(b.limit) + '</span></span></div>' +
          bar(b.pct, isOver ? '#b0483d' : c.color) +
          '<div class="brow-foot"><span class="' + (isOver ? 'over' : '') + '">' + (isOver ? HL.money(-left) + ' over' : HL.money(left) + ' left') + '</span>' +
          '<span class="pct">' + b.pct.toFixed(0) + '%</span></div>' +
          '<div class="budget-edit"><button type="button" class="limit-view" data-limit-view="' + b.id + '">Limit ' + HL.money0(b.limit) + '</button>' +
          '<span class="limit-edit hidden">$ <input type="number" min="0" step="5" value="' + b.limit + '" data-budget="' + b.id + '" aria-label="' + esc(c.name) + ' monthly limit"></span></div>' +
          '</article>';
      }).join('') + '</div>' +
      '<p class="form-note" id="budget-msg">Tap a limit to change it — it saves at once, and the bars and the dashboard follow.</p></section>' +
      '<section class="card"><h2>How the limits are set</h2>' +
      '<p>Each limit comes from the last three months\u2019 average, rounded to the nearest $10, then trimmed where the family chose to spend less. Groceries run ' + HL.money0(store.budgets.groceries) + ' because the Alvarez family cooks at home five nights a week; dining stays at ' + HL.money0(store.budgets.dining) + ' so the Friday takeaway still happens. When a category goes over, the dashboard flags it and the leftover in the others covers it — the month\u2019s total is what matters.</p></section>';

    app.querySelectorAll('[data-limit-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wrap = btn.parentElement;
        btn.classList.add('hidden');
        var ed = wrap.querySelector('.limit-edit');
        ed.classList.remove('hidden');
        var input = ed.querySelector('input');
        input.focus();
        input.select();
      });
    });
    app.querySelectorAll('[data-budget]').forEach(function (input) {
      input.addEventListener('change', function () {
        var v = Math.max(0, Math.round(parseFloat(input.value) || 0));
        var id = input.getAttribute('data-budget');
        store.budgets[id] = v;
        save();
        render();
        var msg = document.getElementById('budget-msg');
        if (msg) msg.textContent = 'Saved. ' + HL.categoryById(id).name + ' is now ' + HL.money0(v) + ' a month.';
      });
      input.addEventListener('blur', function () {
        if (!document.body.contains(input)) return;
        var wrap = input.closest('.budget-edit');
        if (!wrap) return;
        wrap.querySelector('.limit-edit').classList.add('hidden');
        wrap.querySelector('[data-limit-view]').classList.remove('hidden');
      });
    });
  }

  function viewGoals() {
    var totalSaved = store.goals.reduce(function (s, g) { return s + g.saved; }, 0);
    var totalTarget = store.goals.reduce(function (s, g) { return s + g.target; }, 0);
    var monthlySaved = monthStats(store.month).saved;
    app.innerHTML =
      '<section class="pagehead"><div><h1>Savings goals</h1><p class="lede">' + HL.money(totalSaved) + ' saved toward ' + HL.money0(totalTarget) + ' of goals — ' + (totalTarget ? Math.round(totalSaved / totalTarget * 100) : 0) + '% of the way there.</p></div>' +
      '<button type="button" class="btn primary" id="show-goal">+ New goal</button></section>' +
      '<form id="goal-form" class="card form hidden" autocomplete="off"><h2>New savings goal</h2>' +
      '<div class="frow"><label>Goal name<input type="text" id="g-name" placeholder="e.g. New washing machine" required maxlength="60"></label>' +
      '<label>Target ($)<input type="number" id="g-target" min="1" step="10" placeholder="1000" required></label></div>' +
      '<div class="frow"><label>Already saved ($)<input type="number" id="g-saved" min="0" step="10" value="0"></label>' +
      '<label>Why it matters<input type="text" id="g-note" placeholder="A sentence about this goal" maxlength="120"></label></div>' +
      '<div class="frow"><button type="submit" class="btn primary">Add goal</button><button type="button" class="btn" id="cancel-goal">Cancel</button></div></form>' +
      '<section class="goal-grid">' +
      store.goals.map(function (g) {
        var pct = g.target > 0 ? Math.min(100, g.saved / g.target * 100) : 0;
        var left = Math.max(0, g.target - g.saved);
        var eta = monthsText(left, monthlySaved);
        return '<article class="card goal-card" data-goal="' + g.id + '">' +
          '<h2>' + esc(g.name) + '</h2><p class="goal-note">' + esc(g.note || '') + '</p>' +
          '<div class="brow-top"><span class="bnum">' + HL.money(g.saved) + ' <span class="dim">of ' + HL.money0(g.target) + '</span></span><span class="pct">' + pct.toFixed(0) + '%</span></div>' +
          bar(pct, '#2f6f5e') +
          '<p class="goal-left">' + (left > 0 ? HL.money(left) + ' to go' + (eta ? ' — ' + eta + ' at this month\u2019s pace' : '') : 'Fully funded — well done.') + '</p>' +
          '<div class="goal-actions"><label>Add $ <input type="number" min="1" step="5" placeholder="50" class="contrib" data-goal="' + g.id + '" aria-label="Add to ' + esc(g.name) + '"></label>' +
          '<button type="button" class="btn small" data-contrib="' + g.id + '">Add funds</button>' +
          '<button type="button" class="mini danger" data-goal-del="' + g.id + '">Remove goal</button></div>' +
          '</article>';
      }).join('') + '</section>' +
      '<p class="form-note center" id="goal-msg"></p>';

    var form = document.getElementById('goal-form');
    document.getElementById('show-goal').addEventListener('click', function () { form.classList.remove('hidden'); document.getElementById('g-name').focus(); });
    document.getElementById('cancel-goal').addEventListener('click', function () { form.classList.add('hidden'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('g-name').value.trim();
      var target = parseFloat(document.getElementById('g-target').value);
      var saved = parseFloat(document.getElementById('g-saved').value) || 0;
      if (!name || !(target > 0)) return;
      store.goals.push({ id: 'g' + (store.nextGoal++), name: name, target: Math.round(target), saved: Math.round(saved), note: document.getElementById('g-note').value.trim() });
      save();
      render();
    });
    // Assigned, not added: re-rendering the view replaces the handler instead of stacking another one.
    app.onclick = function (e) {
      var c = e.target.closest('[data-contrib]');
      var d = e.target.closest('[data-goal-del]');
      if (c) {
        var gid = c.getAttribute('data-contrib');
        var input = app.querySelector('.contrib[data-goal="' + gid + '"]');
        var amt = parseFloat(input.value);
        if (!(amt > 0)) { document.getElementById('goal-msg').textContent = 'Enter an amount above $0 first.'; return; }
        var g = store.goals.find(function (x) { return x.id === gid; });
        g.saved = Math.round((g.saved + amt) * 100) / 100;
        save();
        document.getElementById('goal-msg').textContent = 'Added ' + HL.money(amt) + ' to ' + g.name + '.';
        render();
      } else if (d) {
        var g2 = store.goals.find(function (x) { return x.id === d.getAttribute('data-goal-del'); });
        if (g2 && window.confirm('Remove the goal “' + g2.name + '”?')) {
          store.goals = store.goals.filter(function (x) { return x.id !== g2.id; });
          save(); render();
        }
      }
    };
  }

  function viewReports() {
    var byCat = spentByCat();
    var cats = HL.CATEGORIES.filter(function (c) { return c.id !== 'income' && byCat[c.id]; })
      .map(function (c) { return { label: c.name, value: byCat[c.id], color: c.color }; })
      .sort(function (a, b) { return b.value - a.value; });
    var st = monthStats(store.month);
    var inc = st.income, exp = st.expenses;
    // Weekly split
    var weeks = [0, 0, 0, 0, 0];
    monthTx().forEach(function (t) {
      if (t.type !== 'expense') return;
      var day = Number(t.date.slice(8, 10));
      var w = Math.min(4, Math.floor((day - 1) / 7));
      weeks[w] += t.amount;
    });
    var weekData = weeks.map(function (v, i) { return { label: 'Week ' + (i + 1), value: Math.round(v), color: '#2f6f5e' }; });
    var top = cats[0];
    var avgDay = exp / daysInMonth(store.month);
    var laterWeeks = weeks.slice(1, 4).filter(function (v) { return v > 0; });
    var weekAvg = laterWeeks.length ? laterWeeks.reduce(function (s, v) { return s + v; }, 0) / laterWeeks.length : avgDay * 7;

    // Insight 1: groceries, counted from this month's data.
    var grocTx = monthTx().filter(function (t) { return t.type === 'expense' && t.category === 'groceries'; });
    var grocOver = grocTx.filter(function (t) { return t.amount > 110; }).length;
    var grocLine;
    if (!grocTx.length) {
      grocLine = 'No grocery shops this month yet.';
    } else {
      grocLine = grocTx.length + (grocTx.length === 1 ? ' shop came' : ' shops came') + ' to ' + HL.money(byCat.groceries || 0) +
        ', inside the ' + HL.money0(store.budgets.groceries) + ' limit — but ' +
        (grocOver === 0 ? 'none of them was' : grocOver === 1 ? 'one of them was' : grocOver + ' of them were') +
        ' over $110. A list before the shop keeps it under $100.';
    }
    // Insight 2: fixed costs — rent plus utilities, both the percentage and the amount.
    var fixed = (byCat.housing || 0) + (byCat.utilities || 0);
    var fixedPct = inc ? Math.round(fixed / inc * 100) : 0;
    // Insight 3: one fewer takeaway a week — gap ÷ what that frees each month.
    var diningTx = monthTx().filter(function (t) { return t.type === 'expense' && t.category === 'dining'; });
    var diningTotal = (byCat.dining || 0) + (byCat.entertainment || 0);
    var takeawayLine = '';
    var goalsSorted = store.goals.slice().sort(function (a, b) { return (a.target - a.saved) - (b.target - b.saved); });
    var nextGoal = goalsSorted.filter(function (g) { return g.target - g.saved > 0; })[0];
    if (diningTx.length && nextGoal) {
      var avgTakeaway = (byCat.dining || 0) / diningTx.length;
      var monthlyExtra = avgTakeaway * 52 / 12;
      var gap = nextGoal.target - nextGoal.saved;
      if (monthlyExtra > 0 && gap > 0) {
        var months = Math.round(gap / monthlyExtra);
        takeawayLine = ' One fewer takeaway a week — about ' + HL.money0(avgTakeaway) + ' — would free about ' + HL.money0(monthlyExtra) +
          ' a month, enough to close the ' + HL.money(gap) + ' gap on \u201C' + esc(nextGoal.name) + '\u201D in about ' + months + ' month' + (months === 1 ? '' : 's') + '.';
      }
    }

    app.innerHTML =
      '<section class="pagehead"><div><h1>Reports</h1><p class="lede">' + HL.monthName(store.month) + ', measured. ' + HL.money(exp) + ' spent across ' + cats.length + ' categories; the biggest, ' + (top ? esc(top.label) : '—') + ', took ' + (top ? HL.money(top.value) : '—') + '.</p></div></section>' +
      '<section class="grid2"><div class="card"><h2>Spending by category</h2>' +
      '<canvas id="bars" width="560" height="340" role="img" aria-label="Spending by category, bar chart"></canvas></div>' +
      '<div class="card"><h2>Week by week</h2>' +
      '<canvas id="weekbars" width="560" height="220" role="img" aria-label="Spending by week, bar chart"></canvas>' +
      '<p class="insight">The first week is the heaviest — rent lands on the 1st. After that the month settles to about ' + HL.money0(weekAvg) + ' a week.</p></div></section>' +
      '<section class="card"><h2>Three things worth knowing</h2><ol class="insights">' +
      '<li><strong>Groceries are the swing category.</strong> ' + grocLine + '</li>' +
      '<li><strong>Fixed costs are ' + fixedPct + '% of income.</strong> Rent plus utilities is ' + HL.money(fixed) + ' of ' + HL.money(inc) + ' in — the household is not house-poor, and the savings rate shows it.</li>' +
      '<li><strong>Small leaks add up.</strong> Dining and entertainment together are ' + HL.money(diningTotal) + '.' + takeawayLine + '</li>' +
      '</ol></section>' +
      '<section class="card"><h2>Category table</h2><table class="ctable"><thead><tr><th>Category</th><th>Spent</th><th>Budget</th><th>Share</th></tr></thead><tbody>' +
      cats.map(function (c) {
        var id = HL.CATEGORIES.find(function (x) { return x.name === c.label; }).id;
        var limit = store.budgets[id] || 0;
        return '<tr><td>' + esc(c.label) + '</td><td>' + HL.money(c.value) + '</td><td>' + HL.money0(limit) + '</td><td>' + (exp ? (c.value / exp * 100).toFixed(1) : '0') + '%</td></tr>';
      }).join('') + '</tbody></table></section>';
    drawBars(document.getElementById('bars'), cats);
    drawBars(document.getElementById('weekbars'), weekData);
  }

  // ---------- router ----------

  function render() {
    app.onclick = null;
    var hash = location.hash || '#/';
    var parts = hash.replace(/^#\/?/, '').split('/');
    var route = parts[0] || 'dashboard';
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === route);
    });
    monthLabel.textContent = HL.monthName(store.month);
    if (route === 'transactions') viewTransactions(parts[1] === 'new');
    else if (route === 'budgets') viewBudgets();
    else if (route === 'goals') viewGoals();
    else if (route === 'reports') viewReports();
    else viewDashboard();
    updateMonthButtons();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);

  // Keep the current month inside the months that actually have data.
  (function () {
    var r = monthRange();
    if (store.month < r.min || store.month > r.max) { store.month = r.max; save(); }
  })();
  render();
})();
