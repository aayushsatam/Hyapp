import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';

const input =
  'w-full px-4 py-3 rounded-[14px] bg-[#F2FBFC] border border-[rgba(6,98,116,0.28)] text-sm font-medium text-[var(--cf-text)] focus:outline-none focus:border-[var(--cf-primary)] focus:ring-4 focus:ring-[var(--cf-primary)]/15';
const primary =
  'w-full inline-flex items-center justify-center gap-2 py-3 rounded-full bg-gradient-to-r from-[#07869C] to-[#0AA3BE] text-white text-sm font-bold shadow-[0_10px_22px_-8px_rgba(5,98,116,.7)] hover:brightness-110 disabled:opacity-60 transition-all';

/** Blocks the app until this device holds the user's encryption key. */
export const KeySetupGate: React.FC = () => {
  const { auth, secure } = useApp();
  const { keyState, keyError, canRestore, setup, restore, fresh } = secure;
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [withPass, setWithPass] = useState(false);

  // First time ever: create the keys silently, no passphrase, no prompt.
  const silent = auth.isAuthenticated && !auth.user?.isAdmin && keyState === 'needs-setup';
  useEffect(() => {
    if (silent) void setup(null);
  }, [silent, setup]);

  if (!auth.isAuthenticated || auth.user?.isAdmin) return null;
  if (keyState !== 'needs-restore' && keyState !== 'error') return null;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const doRestore = () =>
    run(async () => {
      const ok = await restore(pass);
      if (!ok) setError('That passphrase is not correct.');
    });

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto flex items-start sm:items-center justify-center p-4 bg-[#04323B]/55 backdrop-blur-md">
      <div className="w-full max-w-md my-auto rounded-[28px] bg-white p-6 sm:p-7 shadow-[0_30px_70px_-20px_rgba(5,60,72,.55)] cf-fade-in">
        <span className="w-14 h-14 rounded-[18px] bg-gradient-to-br from-[#07869C] to-[#18C8E0] text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(5,98,116,.7)]">
          {keyState === 'needs-restore' ? <KeyRound className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
        </span>

        {keyState === 'needs-restore' && (
          <>
            <h2 className="font-display text-2xl font-extrabold text-[var(--cf-text)] mt-5">Unlock your messages</h2>
            {canRestore ? (
              <>
                <p className="text-sm text-[var(--cf-text-muted)] mt-2 leading-relaxed">
                  This is a new device. Enter your recovery passphrase to read your message history here.
                </p>
                <input
                  type="password"
                  autoFocus
                  className={`${input} mt-5`}
                  placeholder="Recovery passphrase"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void doRestore()}
                />
                {error && <p className="text-sm font-semibold text-[var(--cf-error)] mt-3">{error}</p>}
                <button type="button" disabled={busy || !pass} onClick={() => void doRestore()} className={`${primary} mt-5`}>
                  <KeyRound className="w-4 h-4" /> {busy ? 'Unlocking…' : 'Unlock'}
                </button>
              </>
            ) : (
              <p className="text-sm text-[var(--cf-text-muted)] mt-2 leading-relaxed">
                Your encryption key lives on your other device and no recovery passphrase was set, so your old messages
                cannot be read here. You can still use this device: tap Continue and new messages will work.
              </p>
            )}

            {canRestore && !confirmFresh ? (
              <button type="button" onClick={() => setConfirmFresh(true)} className="w-full mt-4 text-xs font-semibold text-[var(--cf-text-muted)] hover:text-[var(--cf-text)]">
                Forgot it? Start fresh
              </button>
            ) : (
              <div className="mt-5">
                {canRestore && (
                  <p className="text-xs font-semibold text-[var(--cf-text)] leading-relaxed mb-3">
                    Starting fresh creates new keys. Older messages stay unreadable; new ones work normally.
                  </p>
                )}
                {withPass && (
                  <div className="space-y-2.5 mb-3">
                    <input type="password" className={input} placeholder="New recovery passphrase" value={pass} onChange={(e) => setPass(e.target.value)} />
                    <input type="password" className={input} placeholder="Repeat passphrase" value={pass2} onChange={(e) => setPass2(e.target.value)} />
                  </div>
                )}
                {(error || keyError) && <p className="text-xs font-semibold text-[var(--cf-error)] mb-2">{error || keyError}</p>}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (!withPass) return void run(() => fresh(null));
                    if (pass.length < 8) return setError('Use at least 8 characters.');
                    if (pass !== pass2) return setError('The passphrases do not match.');
                    void run(() => fresh(pass));
                  }}
                  className={primary}
                >
                  <Lock className="w-4 h-4" /> {busy ? 'Setting up…' : 'Continue'}
                </button>
                <button
                  type="button"
                  onClick={() => { setWithPass((v) => !v); setError(''); }}
                  className="w-full mt-3 text-xs font-semibold text-[var(--cf-text-muted)] hover:text-[var(--cf-text)]"
                >
                  {withPass ? 'No passphrase needed' : 'Add a recovery passphrase (optional)'}
                </button>
              </div>
            )}
          </>
        )}

        {keyState === 'error' && (
          <>
            <h2 className="font-display text-2xl font-extrabold text-[var(--cf-text)] mt-5">Secure messaging unavailable</h2>
            <p className="text-sm text-[var(--cf-text-muted)] mt-2">{keyError || 'Could not reach the server.'}</p>
            <button type="button" onClick={() => window.location.reload()} className={`${primary} mt-5`}>
              Try again
            </button>
          </>
        )}
      </div>
    </div>
  );
};
