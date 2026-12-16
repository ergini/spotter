// The example: a made-up invoicing screen you can really click through. No key,
// no model, nothing sent. The screen itself is drawn in FakeScreen.tsx.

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
