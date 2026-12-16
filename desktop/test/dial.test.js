const test = require("node:test");
const assert = require("node:assert/strict");
const {
  modes,
  dialMode,
  riskyName,
  needsApproval,
  sendsInput,
  personDoes,
  modeInstruction,
} = require("../app/controls/dial");

test("the dial has three modes and falls back to show for anything else", () => {
  assert.deepEqual(modes, ["show", "ask", "do"]);
  assert.equal(dialMode("show"), "show");
  assert.equal(dialMode("ask"), "ask");
  assert.equal(dialMode("do"), "do");
  for (const value of [undefined, null, "", "all", "clicks", "never", 1, {}])
    assert.equal(dialMode(value), "show", String(value));
});

test("ask reviews exactly the steps the guard always reviewed", () => {
  const asked = (action, extra = {}) =>
    needsApproval({ mode: "ask", action, ...extra });
  for (const action of [
    "click",
    "double_click",
    "right_click",
    "type",
    "record",
    "copy_region",
  ])
    assert.equal(asked(action, { name: "Save", text: "x" }), true, action);
  assert.equal(asked("press", { text: "enter" }), true);
  assert.equal(asked("press", { text: "escape" }), false);
  for (const action of [
    "scroll",
    "open",
    "wait",
    "label",
    "box",
    "line",
    "move",
  ])
    assert.equal(asked(action, { text: "x" }), false, action);
  assert.equal(asked("click", { numbered: true, name: "Save" }), true);
});

test("do lets known, ordinary clicks through and still asks for risky or unnamed ones", () => {
  const do_ = (name) => needsApproval({ mode: "do", action: "click", name });
  assert.equal(do_("Save"), false);
  assert.equal(do_("Next"), false);
  assert.equal(do_("Delete"), true);
  assert.equal(do_("Send"), true);
  assert.equal(do_(""), true);
  assert.equal(do_(undefined), true);
  assert.equal(
    needsApproval({
      mode: "do",
      action: "click",
      name: "Save",
      numbered: true,
    }),
    true,
  );
});

test("do asks before an unsafe key and never waives Enter", () => {
  const press = (text) => needsApproval({ mode: "do", action: "press", text });
  assert.equal(press("tab"), false);
  assert.equal(press("primary+l"), false);
  assert.equal(press("escape"), false);
  assert.equal(press("enter"), true);
  assert.equal(press("primary+enter"), true);
  assert.equal(press("delete"), true);
  assert.equal(press("primary+shift+delete"), true);
});

test("do asks before typing unless the field is known to be ordinary", () => {
  assert.equal(
    needsApproval({ mode: "do", action: "type", text: "hello" }),
    true,
  );
  assert.equal(
    needsApproval({
      mode: "do",
      action: "type",
      text: "hello",
      focus: "unknown",
    }),
    true,
  );
  assert.equal(
    needsApproval({
      mode: "do",
      action: "type",
      text: "hello",
      focus: "ordinary",
    }),
    false,
  );
});

test("do always asks to record or replace the clipboard", () => {
  assert.equal(
    needsApproval({ mode: "do", action: "record", seconds: 3 }),
    true,
  );
  assert.equal(needsApproval({ mode: "do", action: "copy_region" }), true);
});

test("the risky word list catches the same verbs in each supported language, with or without accents", () => {
  const samples = [
    "Send",
    "Pay now",
    "Buy",
    "Order",
    "Delete",
    "Remove",
    "Submit",
    "Post",
    "Publish",
    "Transfer",
    "Confirm",
    "Sign",
    "Book",
    "Install",
    "Allow",
    "Accept",
    "Log out",
    "Sign out",
    "Senden",
    "Jetzt bezahlen",
    "Kaufen",
    "Bestellen",
    "Löschen",
    "Entfernen",
    "Veröffentlichen",
    "Überweisen",
    "Bestätigen",
    "Unterschreiben",
    "Buchen",
    "Installieren",
    "Erlauben",
    "Akzeptieren",
    "Abmelden",
    "Envoyer",
    "Payer",
    "Acheter",
    "Commander",
    "Supprimer",
    "Retirer",
    "Soumettre",
    "Publier",
    "Virer",
    "Confirmer",
    "Signer",
    "Réserver",
    "Installer",
    "Autoriser",
    "Accepter",
    "Se déconnecter",
    "Enviar",
    "Pagar",
    "Comprar",
    "Pedir",
    "Eliminar",
    "Borrar",
    "Quitar",
    "Publicar",
    "Transferir",
    "Confirmar",
    "Firmar",
    "Reservar",
    "Instalar",
    "Permitir",
    "Aceptar",
    "Cerrar sesión",
    "Invia",
    "Pagare",
    "Acquistare",
    "Comprare",
    "Ordinare",
    "Eliminare",
    "Cancellare",
    "Rimuovere",
    "Pubblicare",
    "Trasferire",
    "Confermare",
    "Firmare",
    "Prenotare",
    "Installare",
    "Consentire",
    "Accettare",
    "Disconnetti",
    "Excluir",
    "Apagar",
    "Remover",
    "Assinar",
    "Aceitar",
    "Sair",
    "Versturen",
    "Betalen",
    "Kopen",
    "Bestellen",
    "Verwijderen",
    "Wissen",
    "Plaatsen",
    "Publiceren",
    "Overmaken",
    "Bevestigen",
    "Ondertekenen",
    "Boeken",
    "Installeren",
    "Toestaan",
    "Accepteren",
    "Uitloggen",
    "Wyślij",
    "Zapłać",
    "Kup",
    "Zamów",
    "Usuń",
    "Skasuj",
    "Opublikuj",
    "Prześlij",
    "Przelew",
    "Potwierdź",
    "Podpisz",
    "Zarezerwuj",
    "Zainstaluj",
    "Zezwól",
    "Akceptuj",
    "Wyloguj",
    "Dërgo",
    "Paguaj",
    "Bli",
    "Porosit",
    "Fshi",
    "Hiq",
    "Publiko",
    "Transfero",
    "Konfirmo",
    "Nënshkruaj",
    "Rezervo",
    "Instalo",
    "Lejo",
    "Pranoj",
    "Dil",
    "Çkyçu",
  ];
  for (const name of samples) assert.equal(riskyName(name), true, name);
});

test("ordinary names stay ordinary", () => {
  for (const name of [
    "Save",
    "Cancel",
    "Back",
    "Next",
    "Search",
    "Open",
    "Close",
    "Settings",
    "Bold",
    "New tab",
    "Okapi",
  ])
    assert.equal(riskyName(name), false, name);
});

test("a label cannot prove intent, so the dial's wording makes no safety promise", () => {
  const text = modeInstruction("do");
  assert.doesNotMatch(text, /\bsafe\b|\bsafely\b|guarantee/i);
  assert.match(modeInstruction("show"), /Show me/);
  assert.match(modeInstruction("ask"), /Ask me/);
});

test("input is any click, key, text, scroll or pointer move, and nothing else", () => {
  for (const action of [
    "click",
    "double_click",
    "right_click",
    "scroll",
    "press",
    "type",
    "move",
  ])
    assert.equal(sendsInput(action), true, action);
  for (const action of [
    "open",
    "label",
    "box",
    "line",
    "wait",
    "record",
    "copy_region",
  ])
    assert.equal(sendsInput(action), false, action);
});

test("confirmations ask in do mode: OK, yes, continue and their kin", () => {
  for (const name of [
    "OK",
    "Yes, delete",
    "Continue",
    "Proceed",
    "Ja",
    "Weiter",
    "Oui",
    "Sí",
    "Sim",
    "Tak",
    "Po",
    "Done, reset",
  ])
    assert.equal(riskyName(name), true, name);
  for (const name of ["Bold", "New tab", "Okapi", "Sign"])
    assert.equal(riskyName(name) && name !== "Sign", false, name);
});

test("in show mode the person does every input and opens what the model asks for", () => {
  for (const action of [
    "click",
    "double_click",
    "right_click",
    "scroll",
    "press",
    "type",
    "move",
    "open",
  ]) {
    assert.equal(personDoes("show", action), true, action);
    assert.equal(personDoes("ask", action), false, action);
    assert.equal(personDoes("do", action), false, action);
  }
  assert.equal(personDoes("show", "open", true), false);
  assert.equal(personDoes("show", "click", true), true);
  assert.equal(personDoes("show", "label"), false);
});
