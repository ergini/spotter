// The Model dialog: which AI looks, with the person's own key, or OpenRouter connected.
import { useEffect, useState } from 'react';
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from '@/ui/dialog';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Switch } from '@/ui/switch';
import { PROVIDERS } from './lib/providers.js';
import { useStore, settings, closeSettings, saveSettingsAndMaybeAsk, forgetEverything, startOpenRouter } from './store';

const field = 'grid gap-1.5 text-sm font-[520]';
const select = 'h-10 w-full rounded-lg border border-input bg-card px-3 text-base text-foreground sm:text-sm';

export function SettingsDialog() {
  const open = useStore((s) => s.settingsOpen);
  const [provider, setProvider] = useState('google');
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [base, setBase] = useState('');
  const [remember, setRemember] = useState(false);

  // Fill the form from what is saved each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    const s = settings();
    setProvider(PROVIDERS[s.provider as keyof typeof PROVIDERS] ? s.provider : 'google');
    setKey(s.key || '');
    setModel(s.model || '');
    setBase(s.baseUrl || '');
    setRemember(!!s.remember);
  }, [open]);

  const p = (PROVIDERS as any)[provider];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeSettings()}>
      <DialogPopup className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Which AI should look?</DialogTitle>
          <DialogDescription>Spotter sends one picture of the screen to the AI you pick, each time you ask.</DialogDescription>
        </DialogHeader>
        <DialogPanel className="grid gap-4">
          <label className={field}>
            Provider
            <select
              className={select}
              value={provider}
              onChange={(e) => {
                // A key and a model belong to one provider, so they don't move to the next.
                setProvider(e.target.value);
                setKey('');
                setModel('');
                setBase('');
              }}
            >
              {Object.entries(PROVIDERS).map(([id, v]) => (
                <option key={id} value={id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">{p.note}</p>

          {provider === 'openrouter' && (
            <Button type="button" variant="outline" onClick={startOpenRouter}>
              Connect OpenRouter
            </Button>
          )}

          {p.needsKey && (
            <label className={field}>
              Your key
              <Input type="password" autoComplete="off" spellCheck={false} placeholder={p.keyHint} value={key} onChange={(e) => setKey(e.target.value)} />
              <a className="text-sm font-normal text-muted-foreground underline underline-offset-3" href={p.keyUrl} target="_blank" rel="noopener">
                {p.keyLink}
              </a>
            </label>
          )}

          {!p.needsKey && (
            <label className={field}>
              Address
              <Input type="text" autoComplete="off" spellCheck={false} placeholder={p.baseUrl} value={base} onChange={(e) => setBase(e.target.value)} />
            </label>
          )}

          <label className={field}>
            Model
            <Input type="text" autoComplete="off" spellCheck={false} placeholder={p.defaultModel} value={model} onChange={(e) => setModel(e.target.value)} />
          </label>

          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Remember on this computer</span>
            <Switch checked={remember} onCheckedChange={setRemember} aria-label="Remember on this computer" />
          </label>
          <p className="text-sm text-muted-foreground">The key stays in this browser and goes only to the provider you picked. Nothing goes to Ergin or to Spotter.</p>
        </DialogPanel>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              forgetEverything();
              setKey('');
              setModel('');
              setBase('');
              setRemember(false);
            }}
          >
            Forget everything
          </Button>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button
            type="button"
            onClick={() => saveSettingsAndMaybeAsk({ provider, key: key.trim(), model: model.trim(), baseUrl: base.trim(), remember })}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
