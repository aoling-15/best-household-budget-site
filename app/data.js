// Hearth & Ledger — household budget data + store.
// All figures are the Alvarez family's November 2026, kept in localStorage
// under 'hearth-ledger-v1' so every control on the site really works.

(function () {
  'use strict';

  var KEY = 'hearth-ledger-v1';

  var CATEGORIES = [
    { id: 'housing',      name: 'Housing',      color: '#2f6f5e', icon: '⌂' },
    { id: 'groceries',    name: 'Groceries',    color: '#4a8f3c', icon: '◈' },
    { id: 'transport',    name: 'Transport',    color: '#3a6ea5', icon: '➤' },
    { id: 'utilities',    name: 'Utilities',    color: '#7a5ea8', icon: '⚡' },
    { id: 'dining',       name: 'Dining out',   color: '#c26a3d', icon: '☕' },
    { id: 'entertainment',name: 'Entertainment',color: '#b0487a', icon: '♪' },
    { id: 'health',       name: 'Health',       color: '#3d8f8a', icon: '+' },
    { id: 'shopping',     name: 'Shopping',     color: '#8a6d3b', icon: '▣' },
    { id: 'kids',         name: 'Kids & school',color: '#5b7fa6', icon: '✎' },
    { id: 'pets',         name: 'Pets',         color: '#a85a5a', icon: '♥' },
    { id: 'income',       name: 'Income',       color: '#2f6f5e', icon: '$' },
    { id: 'other',        name: 'Other',        color: '#8a8a8a', icon: '•' }
  ];

  function seedTransactions() {
    // [date, description, category, amount, type] — amount in dollars, positive.
    var rows = [
      // October 2026 — a lighter month, so the month switcher has real figures too.
      ['2026-10-01', 'Monthly salary — Maya', 'income', 4850, 'income'],
      ['2026-10-01', 'Rent — Maple Street apartment', 'housing', 1450, 'expense'],
      ['2026-10-03', 'GreenMart weekly shop', 'groceries', 98.20, 'expense'],
      ['2026-10-05', 'Electric bill — September', 'utilities', 104.75, 'expense'],
      ['2026-10-07', 'Bus & metro pass — Daniel', 'transport', 85, 'expense'],
      ['2026-10-10', 'GreenMart weekly shop', 'groceries', 117.40, 'expense'],
      ['2026-10-12', 'Internet + cable', 'utilities', 65, 'expense'],
      ['2026-10-15', 'Takeaway pizza — Friday', 'dining', 36.90, 'expense'],
      ['2026-10-17', 'GreenMart weekly shop', 'groceries', 88.60, 'expense'],
      ['2026-10-19', 'Gas — Shell, Maple Ave', 'transport', 41.30, 'expense'],
      ['2026-10-22', 'Gym membership — Maya', 'health', 40, 'expense'],
      ['2026-10-24', 'GreenMart weekly shop', 'groceries', 105.80, 'expense'],
      ['2026-10-26', 'Sofia — new school shoes', 'shopping', 56.00, 'expense'],
      ['2026-10-28', 'Dinner out — friends', 'dining', 48.25, 'expense'],
      ['2026-10-30', 'Freelance design — flyer job', 'income', 340, 'income'],
      // November 2026 — the month in full.
      ['2026-11-01', 'Monthly salary — Maya', 'income', 4850, 'income'],
      ['2026-11-01', 'Rent — Maple Street apartment', 'housing', 1450, 'expense'],
      ['2026-11-02', 'GreenMart weekly shop', 'groceries', 86.40, 'expense'],
      ['2026-11-03', 'Electric bill — October', 'utilities', 112.30, 'expense'],
      ['2026-11-04', 'Bus & metro pass — Daniel', 'transport', 85, 'expense'],
      ['2026-11-05', 'Lunch with the team', 'dining', 28.50, 'expense'],
      ['2026-11-06', 'Pharmacy — allergy refill', 'health', 32.10, 'expense'],
      ['2026-11-07', 'GreenMart weekly shop', 'groceries', 124.75, 'expense'],
      ['2026-11-08', 'Cinema — family movie night', 'entertainment', 24, 'expense'],
      ['2026-11-09', 'Gas — Shell, Maple Ave', 'transport', 45.20, 'expense'],
      ['2026-11-10', 'Internet + cable', 'utilities', 65, 'expense'],
      ['2026-11-11', 'Sofia — school supplies', 'kids', 42.30, 'expense'],
      ['2026-11-12', 'Freelance design — logo job', 'income', 620, 'income'],
      ['2026-11-12', 'Takeaway Thai — Friday night', 'dining', 42.80, 'expense'],
      ['2026-11-13', 'Winter coats — Sofia & Leo', 'shopping', 98.90, 'expense'],
      ['2026-11-14', 'GreenMart weekly shop', 'groceries', 93.15, 'expense'],
      ['2026-11-15', 'Vet check — Biscuit', 'pets', 85, 'expense'],
      ['2026-11-16', 'Water bill', 'utilities', 48.60, 'expense'],
      ['2026-11-17', 'Gym membership — Maya', 'health', 40, 'expense'],
      ['2026-11-18', 'Coffee & pastries — bakery', 'dining', 19.25, 'expense'],
      ['2026-11-19', 'Streaming — movies & music', 'entertainment', 16, 'expense'],
      ['2026-11-20', 'Gas — Shell, Maple Ave', 'transport', 38.40, 'expense'],
      ['2026-11-21', 'GreenMart weekly shop', 'groceries', 67.90, 'expense'],
      ['2026-11-22', 'Birthday gift — Grandma Rosa', 'shopping', 65, 'expense'],
      ['2026-11-23', 'Phone plan — family', 'utilities', 55, 'expense'],
      ['2026-11-24', 'Maths tutoring — Leo', 'kids', 120, 'expense'],
      ['2026-11-25', 'Pet food & treats — Biscuit', 'pets', 38.50, 'expense'],
      ['2026-11-26', 'Dinner out — anniversary', 'dining', 56.40, 'expense'],
      ['2026-11-27', 'Books — Sofia reading list', 'entertainment', 18.20, 'expense'],
      ['2026-11-27', 'Bank interest + refund', 'income', 45, 'income'],
      ['2026-11-28', 'GreenMart weekly shop', 'groceries', 112.55, 'expense'],
      ['2026-11-28', 'Household — cleaning supplies', 'shopping', 54.35, 'expense'],
      ['2026-11-28', 'Doctor copay — Leo', 'health', 35, 'expense']
    ];
    return rows.map(function (r, i) {
      return { id: 't' + (i + 1), date: r[0], desc: r[1], category: r[2], amount: r[3], type: r[4] };
    });
  }

  function seed() {
    return {
      version: 1,
      month: '2026-11',
      transactions: seedTransactions(),
      budgets: {
        housing: 1500, groceries: 550, transport: 220, utilities: 300,
        dining: 200, entertainment: 120, health: 150, shopping: 200,
        kids: 200, pets: 130
      },
      goals: [
        { id: 'g1', name: 'Emergency fund', target: 10000, saved: 6400, note: 'Six months of essentials, for peace of mind.' },
        { id: 'g2', name: 'Family trip — Japan', target: 3500, saved: 1850, note: 'Kyoto in the spring, cherry blossoms included.' },
        { id: 'g3', name: 'New car down payment', target: 8000, saved: 2200, note: 'Replace the old hatchback before next winter.' },
        { id: 'g4', name: 'Kitchen refresh', target: 5000, saved: 900, note: 'New countertops and a proper oven.' }
      ],
      nextTx: 100,
      nextGoal: 10
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (data && data.version === 1 && Array.isArray(data.transactions)) return data;
      }
    } catch (e) { /* corrupted storage: reseed below */ }
    var fresh = seed();
    save(fresh);
    return fresh;
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) { /* storage full or unavailable: the page keeps working, changes just don't persist */ }
  }

  function reset() {
    var fresh = seed();
    save(fresh);
    return fresh;
  }

  window.HL = {
    CATEGORIES: CATEGORIES,
    load: load,
    save: save,
    reset: reset,
    categoryById: function (id) {
      for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i];
      return CATEGORIES[CATEGORIES.length - 1];
    },
    money: function (n) {
      return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },
    money0: function (n) {
      return '$' + Math.round(Number(n)).toLocaleString('en-US');
    },
    monthName: function (ym) {
      var parts = ym.split('-');
      var d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
      return d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
    },
    fmtDate: function (iso) {
      var d = new Date(iso + 'T12:00:00');
      return d.toLocaleString('en-US', { month: 'short', day: 'numeric' });
    }
  };
})();
