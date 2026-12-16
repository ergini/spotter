// The one dial that decides who does the work.
//   show: the person does every step. Spotter rings the target and waits.
//   ask:  Spotter does the step and asks before each one that changes something.
//   do:   Spotter does most steps and still asks for the things it can't take back.
const modes = ["show", "ask", "do"];
const defaultMode = "show";

function dialMode(value) {
  return modes.includes(value) ? value : defaultMode;
}

// Words that mark a control whose press can't be taken back. A name is matched
// by its start on each word, so "send" also covers "sending" and "payment".
// Matching only ever asks more often, never less.
const riskyWords = [
  // English
  "send",
  "pay",
  "buy",
  "order",
  "delete",
  "remove",
  "submit",
  "post",
  "publish",
  "transfer",
  "confirm",
  "sign",
  "book",
  "install",
  "allow",
  "accept",
  "log out",
  "logout",
  "sign out",
  "signout",
  // German
  "senden",
  "absenden",
  "bezahlen",
  "kaufen",
  "bestellen",
  "loschen",
  "entfernen",
  "veroffentlichen",
  "uberweisen",
  "bestatigen",
  "unterschreiben",
  "buchen",
  "installieren",
  "erlauben",
  "akzeptieren",
  "abmelden",
  // French
  "envoyer",
  "payer",
  "acheter",
  "commander",
  "supprimer",
  "retirer",
  "soumettre",
  "publier",
  "virer",
  "confirmer",
  "signer",
  "reserver",
  "installer",
  "autoriser",
  "accepter",
  "deconnecter",
  "valider",
  // Spanish
  "enviar",
  "pagar",
  "comprar",
  "pedir",
  "eliminar",
  "borrar",
  "quitar",
  "publicar",
  "transferir",
  "confirmar",
  "firmar",
  "reservar",
  "instalar",
  "permitir",
  "aceptar",
  "cerrar sesion",
  // Italian
  "invia",
  "inviare",
  "pagare",
  "acquistare",
  "comprare",
  "ordinare",
  "eliminare",
  "cancellare",
  "rimuovere",
  "pubblicare",
  "trasferire",
  "confermare",
  "firmare",
  "prenotare",
  "installare",
  "consentire",
  "accettare",
  "disconnetti",
  // Portuguese
  "enviar",
  "pagar",
  "comprar",
  "pedir",
  "excluir",
  "apagar",
  "remover",
  "publicar",
  "transferir",
  "confirmar",
  "assinar",
  "reservar",
  "instalar",
  "permitir",
  "aceitar",
  "sair",
  // Dutch
  "versturen",
  "betalen",
  "kopen",
  "bestellen",
  "verwijderen",
  "wissen",
  "plaatsen",
  "publiceren",
  "overmaken",
  "bevestigen",
  "ondertekenen",
  "boeken",
  "installeren",
  "toestaan",
  "accepteren",
  "uitloggen",
  // Polish
  "wyslij",
  "zaplac",
  "kup",
  "zamow",
  "usun",
  "skasuj",
  "opublikuj",
  "przeslij",
  "przelew",
  "potwierdz",
  "podpisz",
  "zarezerwuj",
  "zainstaluj",
  "zezwol",
  "akceptuj",
  "wyloguj",
  // Albanian
  "dergo",
  "paguaj",
  "bli",
  "porosit",
  "fshi",
  "hiq",
  "publiko",
  "transfero",
  "konfirmo",
  "nenshkruaj",
  "rezervo",
  "instalo",
  "lejo",
  "pranoj",
  "pranoje",
  "dil",
  "ckycu",
  // Confirmations and irreversible state changes, English
  "ok",
  "okay",
  "yes",
  "continue",
  "proceed",
  "agree",
  "approve",
  "apply",
  "checkout",
  "check out",
  "purchase",
  "subscribe",
  "upgrade",
  "donate",
  "reply",
  "share",
  "invite",
  "forward",
  "empty",
  "erase",
  "wipe",
  "format",
  "reset",
  "discard",
  "replace",
  "overwrite",
  "uninstall",
  "turn off",
  "disable",
  "merge",
  "deploy",
  "close account",
  // German
  "ja",
  "weiter",
  "zustimmen",
  "anwenden",
  "abonnieren",
  "antworten",
  "teilen",
  "einladen",
  "weiterleiten",
  "leeren",
  "zurucksetzen",
  "verwerfen",
  "ersetzen",
  "uberschreiben",
  "deinstallieren",
  "ausschalten",
  "deaktivieren",
  "zusammenfuhren",
  "bereitstellen",
  "schliessen",
  // French
  "oui",
  "continuer",
  "approuver",
  "appliquer",
  "abonner",
  "mettre a niveau",
  "partager",
  "repondre",
  "transferer",
  "vider",
  "effacer",
  "formater",
  "reinitialiser",
  "remplacer",
  "ecraser",
  "desinstaller",
  "desactiver",
  "fusionner",
  "deployer",
  "fermer le compte",
  "d accord",
  // Spanish
  "si",
  "continuar",
  "aprobar",
  "aplicar",
  "suscribirse",
  "compartir",
  "responder",
  "reenviar",
  "invitar",
  "vaciar",
  "restablecer",
  "reemplazar",
  "sobrescribir",
  "desinstalar",
  "desactivar",
  "fusionar",
  "desplegar",
  "cerrar cuenta",
  "de acuerdo",
  // Italian
  "continua",
  "avanti",
  "approva",
  "applica",
  "abbonati",
  "condividi",
  "rispondi",
  "inoltra",
  "svuota",
  "ripristina",
  "sostituisci",
  "sovrascrivi",
  "disinstalla",
  "disattiva",
  "unisci",
  "distribuisci",
  "chiudi account",
  "d accordo",
  // Portuguese
  "sim",
  "continuar",
  "aprovar",
  "aplicar",
  "compartilhar",
  "responder",
  "encaminhar",
  "esvaziar",
  "limpar",
  "redefinir",
  "substituir",
  "sobrescrever",
  "desinstalar",
  "desativar",
  "desligar",
  "mesclar",
  "implantar",
  "fechar conta",
  "concordo",
  // Dutch
  "doorgaan",
  "goedkeuren",
  "toepassen",
  "abonneren",
  "delen",
  "beantwoorden",
  "doorsturen",
  "leegmaken",
  "resetten",
  "vervangen",
  "overschrijven",
  "deinstalleren",
  "uitschakelen",
  "samenvoegen",
  "implementeren",
  "account sluiten",
  "akkoord",
  // Polish
  "tak",
  "dalej",
  "zgadzam sie",
  "zatwierdz",
  "zastosuj",
  "subskrybuj",
  "udostepnij",
  "odpowiedz",
  "przekaz",
  "oproznij",
  "wyczysc",
  "resetuj",
  "zastap",
  "nadpisz",
  "odinstaluj",
  "wylacz",
  "scal",
  "wdroz",
  "zamknij konto",
  // Albanian
  "po",
  "vazhdo",
  "aprovo",
  "zbato",
  "abonohu",
  "ndaj",
  "pergjigju",
  "dakord",
  "rivendos",
  "zbraz",
  "pastro",
  "zevendeso",
  "mbishkruaj",
  "cinstalo",
  "caktivizo",
  "bashko",
  "mbyll llogarine",
];

// Lower case, no accents, single spaces, so "Löschen" and "loschen" match.
function plain(text) {
  return String(text)
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/ł/gi, "l")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// Short words such as "ok", "si" or "po" match only as whole words, so they
// can't fire inside longer names. Longer words match at the start of a word.
const riskyPatterns = riskyWords.map((word) => {
  const text = plain(word);
  return text.length <= 3
    ? new RegExp("(?:^| )" + text + "(?= |$)")
    : new RegExp("(?:^| )" + text);
});

// A control name that suggests something irreversible, or no name at all.
function riskyName(name) {
  const text = plain(name ?? "");
  if (!text) return true;
  return riskyPatterns.some((pattern) => pattern.test(text));
}

// Keys that only move focus or scroll and can't submit or change anything.
const safeKey =
  /^(?:tab|shift\+tab|escape|left|right|up|down|home|end|pageup|pagedown|primary\+[lfta=\-1-9]|ctrl\+(?:shift\+)?tab)$/i;

// Returns true when Spotter must ask the person before this step. Only steps
// that can change something are considered (the same set the guard reviews):
// clicks, unsafe keys, typing, recording and copying a screenshot. "ask" asks
// for all of them. "do" asks only for the ones it cannot take back: a click
// whose name is unknown or suggests a risky action, an unsafe key, a recording
// or clipboard change, and typing unless the field is known to be ordinary.
// focus is "ordinary" only when that is established, otherwise "unknown".
// Spotter cannot read keyboard focus yet, so "do" asks before typing.
function needsApproval({
  mode,
  action,
  name,
  text,
  numbered = false,
  focus = "unknown",
}) {
  if (numbered) return true;
  const clicks = ["click", "double_click", "right_click"].includes(action);
  const reviewed =
    clicks ||
    ["type", "record", "copy_region"].includes(action) ||
    (action === "press" && !safeKey.test(String(text ?? "")));
  if (!reviewed) return false;
  if (mode !== "do") return true;
  if (clicks) return riskyName(name);
  if (action === "type") return focus !== "ordinary";
  return true;
}

// Whether a step sends a click, key, text, scroll or pointer move to another app.
const inputActions = [
  "click",
  "double_click",
  "right_click",
  "scroll",
  "press",
  "type",
  "move",
];
const sendsInput = (action) => inputActions.includes(action);

// In "show" the person does every step that sends input, and opens programs
// the model asks for. ownCommand is a command the person typed into the bar,
// such as "open calculator", which Spotter may carry out itself.
const personDoes = (mode, action, ownCommand = false) =>
  mode === "show" && (sendsInput(action) || (action === "open" && !ownCommand));

module.exports = {
  modes,
  defaultMode,
  dialMode,
  riskyWords,
  riskyName,
  needsApproval,
  sendsInput,
  personDoes,
  inputActions,
  safeKey,
  plain,
};

// Sentences the model reads, so it words its steps for the mode on.
function modeInstruction(mode) {
  if (mode === "show")
    return 'Mode: Show me. Spotter never acts on the desktop for you. Each action is done by the person. For every step, write a plain instruction in the step\'s instruction field, such as "Click Save in the top right", and send one action at a time. Spotter rings the target, waits for the person, and tells you what happened. Then look at the new screen before the next step.';
  if (mode === "ask")
    return "Mode: Ask me. Spotter does the steps and asks the person before each one that changes something.";
  return "Mode: Do it. Spotter does the steps and still asks the person before anything it cannot take back.";
}
module.exports.modeInstruction = modeInstruction;
