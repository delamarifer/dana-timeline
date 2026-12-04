(function () {
  'use strict';

  var KEY = 'dana-timeline-v1';
  var MONTHS = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'];
  var NEXT_MONTH = '2027-06';
  var MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var OWNERS = ['Fernanda', 'Libby', 'Rebecca', 'Sally', 'Partner', 'Other'];

  var state = null;
  var hidden = {};          // workstream id -> true when filtered out
  var view = 'all';         // 'all' or 'one'
  var oneIdx = 0;
  var editingId = null;

  /* ---------- data ---------- */

  function committed() {
    return JSON.parse(JSON.stringify(window.COMMITTED_DATA));
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        var p = JSON.parse(raw);
        if (p && p.events) {
          if (!p.workstreams) p.workstreams = committed().workstreams;
          return p;
        }
      } catch (e) { /* fall through to committed */ }
    }
    return committed();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function ws(id) {
    for (var i = 0; i < state.workstreams.length; i++) {
      if (state.workstreams[i].id === id) return state.workstreams[i];
    }
    return { id: id, label: id, color: '#888' };
  }

  function newId() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* ---------- dates ---------- */

  function ymd(d) {
    var m = String(d.getMonth() + 1), day = String(d.getDate());
    return d.getFullYear() + '-' + (m.length < 2 ? '0' + m : m) + '-' + (day.length < 2 ? '0' + day : day);
  }
  function parse(s) {
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function monthOf(dateStr) { return dateStr.slice(0, 7); }
  function daysBetween(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); }
  function addDays(dateStr, n) {
    var d = parse(dateStr); d.setDate(d.getDate() + n); return ymd(d);
  }
  function monthLabel(key) {
    var p = key.split('-');
    return { name: MONTH_NAMES[+p[1] - 1], year: p[0] };
  }

  // every date an event occupies
  function spanDates(ev) {
    if (!ev.date) return [];
    if (!ev.dateEnd || ev.dateEnd === ev.date) return [ev.date];
    var out = [], cur = ev.date, guard = 0;
    while (guard++ < 400) {
      out.push(cur);
      if (cur === ev.dateEnd) break;
      cur = addDays(cur, 1);
    }
    return out;
  }

  /* ---------- chips ---------- */

  function chipEl(ev, dayKey) {
    var w = ws(ev.workstream);
    var el = document.createElement('div');
    el.className = 'chip ' + (ev.status === 'decided' ? 'decided' : 'proposed');
    el.style.setProperty('--c', w.color);
    el.dataset.id = ev.id;
    if (dayKey) el.dataset.day = dayKey;
    if (hidden[ev.workstream]) el.classList.add('hidden');
    var span = spanDates(ev);
    var suffix = '';
    if (span.length > 1 && dayKey) {
      if (dayKey === span[0]) suffix = ' (starts)';
      else if (dayKey === span[span.length - 1]) suffix = ' (ends)';
    }
    el.innerHTML = '<span class="dot"></span>' + esc(ev.title) + esc(suffix);
    el.title = w.label + (ev.owner ? ', ' + ev.owner : '') + (ev.milestone ? ', ' + ev.milestone : '') + (ev.notes ? '\n' + ev.notes : '');
    return el;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------- render ---------- */

  function render() {
    renderLegend();
    renderMonths();
    renderBacklog();
  }

  function renderLegend() {
    var box = document.getElementById('legend');
    box.innerHTML = '';
    state.workstreams.forEach(function (w) {
      var b = document.createElement('button');
      b.className = 'lg ' + (hidden[w.id] ? 'off' : 'on');
      b.innerHTML = '<span class="sw" style="background:' + w.color + '"></span>' + esc(w.label);
      b.onclick = function () { hidden[w.id] = !hidden[w.id]; render(); };
      box.appendChild(b);
    });
  }

  function renderMonths() {
    var host = document.getElementById('months');
    host.innerHTML = '';
    var list = view === 'all' ? MONTHS : [MONTHS[oneIdx]];
    list.forEach(function (key) { host.appendChild(monthBlock(key)); });
    if (view === 'all' || oneIdx === MONTHS.length - 1) host.appendChild(comingNext());
  }

  function monthBlock(key) {
    var lab = monthLabel(key);
    var wrap = document.createElement('section');
    wrap.className = 'month';

    var head = document.createElement('div');
    head.className = 'month-head';
    head.innerHTML = '<h2>' + lab.name + '</h2><span class="yr">' + lab.year + '</span>';
    wrap.appendChild(head);

    // month strip
    var strip = document.createElement('div');
    strip.className = 'strip';
    strip.dataset.drop = 'month:' + key;
    var addB = document.createElement('button');
    addB.className = 'add'; addB.textContent = '+';
    addB.title = 'Add an item to this month';
    addB.onclick = function () { openEditor(null, { month: key }); };
    strip.appendChild(addB);
    var sl = document.createElement('div');
    sl.className = 'strip-label'; sl.textContent = 'Sometime this month';
    strip.appendChild(sl);
    var sc = document.createElement('div');
    sc.className = 'chips';
    state.events.filter(function (e) { return !e.date && e.month === key; })
      .forEach(function (e) { sc.appendChild(chipEl(e)); });
    strip.appendChild(sc);
    wrap.appendChild(strip);

    // day header
    var dow = document.createElement('div');
    dow.className = 'dow';
    DOW.forEach(function (d) { var c = document.createElement('div'); c.textContent = d; dow.appendChild(c); });
    wrap.appendChild(dow);

    // grid
    var p = key.split('-');
    var year = +p[0], mon = +p[1] - 1;
    var first = new Date(year, mon, 1);
    var startPad = first.getDay();
    var daysIn = new Date(year, mon + 1, 0).getDate();
    var cells = startPad + daysIn;
    var rows = Math.ceil(cells / 7) * 7;

    var grid = document.createElement('div');
    grid.className = 'grid';
    var today = ymd(new Date());

    for (var i = 0; i < rows; i++) {
      var cell = document.createElement('div');
      cell.className = 'cell';
      var dnum = i - startPad + 1;
      if (dnum < 1 || dnum > daysIn) {
        cell.classList.add('pad');
      } else {
        var dk = key + '-' + (dnum < 10 ? '0' + dnum : dnum);
        cell.dataset.drop = 'day:' + dk;
        if (dk === today) cell.classList.add('today');
        var num = document.createElement('div');
        num.className = 'num'; num.textContent = dnum;
        cell.appendChild(num);
        var ab = document.createElement('button');
        ab.className = 'add'; ab.textContent = '+';
        ab.title = 'Add an item on this day';
        (function (d) { ab.onclick = function () { openEditor(null, { date: d }); }; })(dk);
        cell.appendChild(ab);
        var chips = document.createElement('div');
        chips.className = 'chips';
        state.events.forEach(function (e) {
          if (spanDates(e).indexOf(dk) !== -1) chips.appendChild(chipEl(e, dk));
        });
        cell.appendChild(chips);
      }
      grid.appendChild(cell);
    }
    wrap.appendChild(grid);
    return wrap;
  }

  function comingNext() {
    var wrap = document.createElement('section');
    wrap.className = 'month';
    var strip = document.createElement('div');
    strip.className = 'strip';
    strip.dataset.drop = 'month:' + NEXT_MONTH;
    var sl = document.createElement('div');
    sl.className = 'strip-label';
    sl.textContent = 'Coming next, June 2027';
    strip.appendChild(sl);
    var sc = document.createElement('div');
    sc.className = 'chips';
    state.events.filter(function (e) { return !e.date && e.month === NEXT_MONTH; })
      .forEach(function (e) { sc.appendChild(chipEl(e)); });
    strip.appendChild(sc);
    wrap.appendChild(strip);
    return wrap;
  }

  function renderBacklog() {
    var box = document.getElementById('backlog');
    box.innerHTML = '';
    state.events.filter(function (e) { return !e.date && !e.month; })
      .forEach(function (e) { box.appendChild(chipEl(e)); });
  }

  /* ---------- drag and drop, pointer based ---------- */

  var drag = null;

  document.addEventListener('pointerdown', function (ev) {
    var chip = ev.target.closest ? ev.target.closest('.chip') : null;
    if (!chip || ev.button === 1 || ev.button === 2) return;
    drag = { id: chip.dataset.id, el: chip, x0: ev.clientX, y0: ev.clientY, moved: false, ghost: null, over: null };
  });

  document.addEventListener('pointermove', function (ev) {
    if (!drag) return;
    var dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
    if (!drag.moved && dx * dx + dy * dy < 20) return;
    if (!drag.moved) {
      drag.moved = true;
      drag.el.classList.add('dragging');
      var g = drag.el.cloneNode(true);
      g.classList.add('ghost');
      g.classList.remove('dragging');
      document.body.appendChild(g);
      drag.ghost = g;
    }
    ev.preventDefault();
    drag.ghost.style.left = (ev.clientX + 8) + 'px';
    drag.ghost.style.top = (ev.clientY + 8) + 'px';
    drag.ghost.style.display = 'none';
    var under = document.elementFromPoint(ev.clientX, ev.clientY);
    drag.ghost.style.display = '';
    var target = under && under.closest ? under.closest('[data-drop]') : null;
    if (drag.over && drag.over !== target) drag.over.classList.remove('drop');
    if (target) target.classList.add('drop');
    drag.over = target;
  }, { passive: false });

  document.addEventListener('pointerup', function (ev) {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.ghost) d.ghost.remove();
    d.el.classList.remove('dragging');
    if (d.over) d.over.classList.remove('drop');

    if (!d.moved) { openEditor(d.id); return; }
    if (!d.over) return;

    var e = find(d.id);
    if (!e) return;
    var spec = d.over.dataset.drop;
    if (spec === 'backlog') {
      e.date = null; e.dateEnd = null; e.month = null;
    } else if (spec.indexOf('month:') === 0) {
      e.date = null; e.dateEnd = null; e.month = spec.slice(6);
    } else if (spec.indexOf('day:') === 0) {
      var nd = spec.slice(4);
      var len = e.date && e.dateEnd ? daysBetween(e.date, e.dateEnd) : 0;
      e.date = nd;
      e.dateEnd = len > 0 ? addDays(nd, len) : null;
      e.month = null;
    }
    save(); render();
  });

  function find(id) {
    for (var i = 0; i < state.events.length; i++) if (state.events[i].id === id) return state.events[i];
    return null;
  }

  /* ---------- editor ---------- */

  function openEditor(id, preset) {
    editingId = id;
    var e = id ? find(id) : null;
    var fWs = document.getElementById('fWs');
    fWs.innerHTML = '';
    state.workstreams.forEach(function (w) {
      var o = document.createElement('option');
      o.value = w.id; o.textContent = w.label; fWs.appendChild(o);
    });
    var fMonth = document.getElementById('fMonth');
    fMonth.innerHTML = '<option value="">None</option>';
    MONTHS.concat([NEXT_MONTH]).forEach(function (m) {
      var lab = monthLabel(m);
      var o = document.createElement('option');
      o.value = m; o.textContent = lab.name + ' ' + lab.year; fMonth.appendChild(o);
    });
    var fOwner = document.getElementById('fOwner');
    fOwner.innerHTML = '';
    OWNERS.forEach(function (o2) {
      var o = document.createElement('option'); o.value = o2; o.textContent = o2; fOwner.appendChild(o);
    });

    document.getElementById('dlgTitle').textContent = e ? 'Edit item' : 'New item';
    document.getElementById('fTitle').value = e ? e.title : '';
    fWs.value = e ? e.workstream : state.workstreams[0].id;
    document.getElementById('fStatus').value = e ? e.status : 'proposed';
    document.getElementById('fDate').value = e ? (e.date || '') : ((preset && preset.date) || '');
    fMonth.value = e ? (e.month || '') : ((preset && preset.month) || '');
    var ow = e ? (e.owner || '') : '';
    if (ow && OWNERS.indexOf(ow) === -1) {
      fOwner.value = 'Other';
      document.getElementById('fOwner2').value = ow;
    } else {
      fOwner.value = ow || 'Fernanda';
      document.getElementById('fOwner2').value = '';
    }
    document.getElementById('fMilestone').value = e ? (e.milestone || '') : '';
    document.getElementById('fNotes').value = e ? (e.notes || '') : '';
    document.getElementById('dlgDelete').style.visibility = e ? 'visible' : 'hidden';
    document.getElementById('mask').hidden = false;
    document.getElementById('fTitle').focus();
  }

  function closeEditor() {
    document.getElementById('mask').hidden = true;
    editingId = null;
  }

  function saveEditor() {
    var title = document.getElementById('fTitle').value.trim();
    if (!title) { document.getElementById('fTitle').focus(); return; }
    var date = document.getElementById('fDate').value || null;
    var month = document.getElementById('fMonth').value || null;
    if (date) month = null;
    var owner = document.getElementById('fOwner').value;
    if (owner === 'Other') owner = document.getElementById('fOwner2').value.trim() || 'Other';

    var e = editingId ? find(editingId) : null;
    if (!e) {
      e = { id: newId(), dateEnd: null };
      state.events.push(e);
    }
    e.title = title;
    e.workstream = document.getElementById('fWs').value;
    e.status = document.getElementById('fStatus').value;
    if (e.date && date && e.dateEnd) {
      var len = daysBetween(e.date, e.dateEnd);
      e.dateEnd = len > 0 ? addDays(date, len) : null;
    } else if (!date) {
      e.dateEnd = null;
    }
    e.date = date;
    e.month = month;
    e.owner = owner;
    e.milestone = document.getElementById('fMilestone').value.trim();
    e.notes = document.getElementById('fNotes').value.trim();
    save(); closeEditor(); render();
  }

  function deleteEditing() {
    if (!editingId) return;
    if (!confirm('Delete this item?')) return;
    state.events = state.events.filter(function (e) { return e.id !== editingId; });
    save(); closeEditor(); render();
  }

  /* ---------- export, import, reset ---------- */

  function exportJSON() {
    var blob = new Blob([JSON.stringify(state, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'events.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function importJSON(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var p = JSON.parse(r.result);
        if (!p || !p.events) throw new Error('no events');
        if (!p.workstreams) p.workstreams = committed().workstreams;
        state = p; save(); render();
      } catch (err) {
        alert('That file could not be read as timeline data.');
      }
    };
    r.readAsText(file);
  }

  function resetAll() {
    if (!confirm('Discard local edits and go back to the committed version?')) return;
    try { localStorage.removeItem(KEY); } catch (e) {}
    state = committed(); render();
  }

  /* ---------- wiring ---------- */

  function setView(v) {
    view = v;
    document.getElementById('viewAll').classList.toggle('on', v === 'all');
    document.getElementById('viewOne').classList.toggle('on', v === 'one');
    document.getElementById('navOne').hidden = v !== 'one';
    renderMonths();
  }

  function init() {
    if (!window.COMMITTED_DATA) {
      document.getElementById('months').textContent = 'Event data did not load. Check that data/events.js is present.';
      return;
    }
    state = load();
    state.events.forEach(function (e) { if (!('dateEnd' in e)) e.dateEnd = null; });

    document.getElementById('viewAll').onclick = function () { setView('all'); };
    document.getElementById('viewOne').onclick = function () {
      var t = ymd(new Date()).slice(0, 7);
      var i = MONTHS.indexOf(t);
      oneIdx = i === -1 ? 0 : i;
      setView('one');
    };
    document.getElementById('prevM').onclick = function () {
      if (oneIdx > 0) { oneIdx--; renderMonths(); }
    };
    document.getElementById('nextM').onclick = function () {
      if (oneIdx < MONTHS.length - 1) { oneIdx++; renderMonths(); }
    };
    document.getElementById('exportBtn').onclick = exportJSON;
    document.getElementById('importBtn').onclick = function () { document.getElementById('fileIn').click(); };
    document.getElementById('fileIn').onchange = function (ev) {
      if (ev.target.files && ev.target.files[0]) importJSON(ev.target.files[0]);
      ev.target.value = '';
    };
    document.getElementById('resetBtn').onclick = resetAll;
    document.getElementById('printBtn').onclick = function () { window.print(); };
    document.getElementById('addBacklog').onclick = function () { openEditor(null, {}); };
    document.getElementById('dlgCancel').onclick = closeEditor;
    document.getElementById('dlgSave').onclick = saveEditor;
    document.getElementById('dlgDelete').onclick = deleteEditing;
    document.getElementById('mask').onclick = function (ev) {
      if (ev.target === document.getElementById('mask')) closeEditor();
    };
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !document.getElementById('mask').hidden) closeEditor();
    });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
