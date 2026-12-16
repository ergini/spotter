// The example: a made-up invoicing screen you can really click through. No key,
// no model, nothing sent.

export const DEMO_TASK = 'How do I add a 19% VAT rate?';

// `view` is what the screen shows while this step is open. Clicking the target
// (or Next) moves on, just like on a real screen.
export const DEMO_STEPS = [
  { view: 'invoices', say: 'Open Settings. It sits at the bottom of the menu.', targetId: 'demo-settings' },
  { view: 'settings', say: 'Now Tax rates, the third card.', targetId: 'demo-tax' },
  { view: 'rates', say: 'Press Add rate.', targetId: 'demo-add' },
  { view: 'form', say: '19 is already in the box, so just press Save.', targetId: 'demo-save' },
  { view: 'saved', say: "That's it. New invoices can use 19% now.", targetId: null, done: true },
];

const row = (a, b, c) => `<div class="f-row"><span>${a}</span><span>${b}</span><span>${c}</span></div>`;
const card = (title, text, id = '') =>
  `<button type="button" class="f-card"${id ? ` id="${id}"` : ''}><b>${title}</b><span>${text}</span></button>`;

const RATES = row('Reduced', '7%', 'Germany') + row('Zero', '0%', 'Export');

const VIEWS = {
  invoices: `<h3>Invoices</h3>
    <div class="f-list">${row('1042', 'Berg M&ouml;bel', '1,240.00')}${row('1043', 'Lindqvist AB', '860.00')}${row('1044', 'Atelier Roux', '430.00')}${row('1045', 'Keller GmbH', '2,115.00')}</div>`,
  settings: `<h3>Settings</h3>
    <div class="f-cards">${card('Company', 'Name, address, logo')}${card('Reminders', 'When and how often')}${card('Tax rates', 'VAT per country', 'demo-tax')}${card('Team', 'Who can do what')}</div>`,
  rates: `<div class="f-head"><h3>Tax rates</h3><button type="button" class="f-btn" id="demo-add">Add rate</button></div>
    <div class="f-list">${RATES}</div>`,
  form: `<h3>New tax rate</h3>
    <div class="f-form"><label>Name<input readonly tabindex="-1" value="Standard"></label><label>Rate<input readonly tabindex="-1" value="19%"></label>
    <button type="button" class="f-btn dark" id="demo-save">Save</button></div>`,
  saved: `<div class="f-head"><h3>Tax rates</h3><span class="f-btn">Add rate</span></div>
    <div class="f-list">${row('Standard', '19%', 'Germany')}${RATES}</div>`,
};

export function renderFakeScreen(doc = document) {
  const el = doc.createElement('div');
  el.className = 'fake';
  el.innerHTML = `
    <div class="f-bar"><i></i><i></i><i></i></div>
    <div class="f-body">
      <nav class="f-nav"><span data-on="invoices">Invoices</span><span>Customers</span><span>Reports</span><button type="button" id="demo-settings" data-on="settings rates form saved">Settings</button></nav>
      <div class="f-main"></div>
    </div>`;
  return el;
}

export function showFakeView(el, view) {
  el.querySelector('.f-main').innerHTML = VIEWS[view];
  for (const item of el.querySelectorAll('[data-on]')) item.classList.toggle('on', item.dataset.on.split(' ').includes(view));
}
