const $ = (s) => document.querySelector(s);
const keyInput = $('#key');
keyInput.value = sessionStorage.getItem('ng-admin') || '';
let leads = [];

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text ?? '';
  return td;
}

async function load() {
  $('#err').textContent = '';
  const res = await fetch('/api/admin/leads', { headers: { 'x-admin-key': keyInput.value } });
  const data = await res.json().catch(() => ({ ok: false, errors: ['Server error.'] }));
  if (!data.ok) {
    $('#err').textContent = data.errors.join(' ');
    return;
  }
  sessionStorage.setItem('ng-admin', keyInput.value);
  leads = data.leads;
  const body = $('#table tbody');
  body.replaceChildren(
    ...leads.map((l) => {
      const tr = document.createElement('tr');
      const link = document.createElement('a');
      link.href = `https://wa.me/${l.phone.replace(/^(\+|00)?92|^0/, '92')}`;
      link.textContent = l.phone;
      link.target = '_blank';
      const phone = document.createElement('td');
      phone.append(link);
      tr.append(cell(new Date(l.createdAt).toLocaleString()), cell(l.name), phone, cell(l.area), cell(l.plan), cell(l.monthlyBill?.toLocaleString()), cell(l.message));
      return tr;
    }),
  );
  $('#count').textContent = `${leads.length} lead${leads.length === 1 ? '' : 's'}`;
  $('#table').hidden = $('#toolbar').hidden = false;
}

$('#login').addEventListener('submit', (e) => {
  e.preventDefault();
  load();
});
if (keyInput.value) load();

$('#csv').addEventListener('click', () => {
  const cols = ['createdAt', 'name', 'phone', 'area', 'plan', 'monthlyBill', 'message'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(','), ...leads.map((l) => cols.map((c) => esc(l[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `noorgrid-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
});
