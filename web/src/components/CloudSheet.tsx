import { useState } from 'react';
import { useStore } from '../store';
import { Sheet } from './ui';
import { Icon } from './Icon';
import { useToast } from './Toast';
import { haptic } from '../haptics';
import { passwordProblem, tidyCode } from '../cloudCrypto';

export type CloudMode = 'on' | 'restore' | 'recover';

/**
 * Turning the cloud copy on, signing back in, and the forgotten-password path.
 *
 * Three steps at most, no email anywhere: a username and a password to get in,
 * and a recovery code for the day the password is gone. Everything that can go
 * wrong says so in the sheet, beside the field that caused it.
 */
export function CloudSheet({
  mode,
  onClose,
  onDone,
}: {
  mode: CloudMode;
  onClose: () => void;
  /** Called after a restore or a recovery, so the caller can say what happened. */
  onDone?: (what: 'on' | 'restored' | 'recovered') => void;
}) {
  const { startCloud, signInToCloud, recoverCloud, cloudBusy } = useStore();
  const notify = useToast();

  // The mode can change inside the sheet: "forgot your password?" is one tap
  // from signing in, and there is a way back.
  const [view, setView] = useState<CloudMode>(mode);
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const title =
    step === 'code'
      ? 'Your recovery code'
      : view === 'on'
        ? 'Keep a copy in the cloud'
        : view === 'restore'
          ? 'Sign in to get your log back'
          : 'Forgot your password?';

  const saveCode = async () => {
    const text = `LouiseFit recovery code: ${recoveryCode}\nKeep this. It is the only way back in without the password.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'LouiseFit recovery code', text });
        return;
      }
    } catch {
      // She closed the sheet; fall through to the clipboard.
    }
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied — paste it into your notes');
    } catch {
      notify('Could not copy. Write it down from the screen.');
    }
  };

  const submit = async () => {
    setError(null);
    try {
      if (view === 'on') {
        if (password !== confirm) {
          setError('The two passwords do not match.');
          return;
        }
        const weak = passwordProblem(password);
        if (weak) {
          setError(weak);
          return;
        }
        const generated = await startCloud(username, password);
        setRecoveryCode(generated);
        setStep('code');
        haptic('medium');
        return;
      }

      if (view === 'restore') {
        await signInToCloud(username, password);
        onDone?.('restored');
        onClose();
        return;
      }

      await recoverCloud(username, tidyCode(code), password);
      onDone?.('recovered');
      onClose();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'That did not work.');
    }
  };

  const busyLabel = cloudBusy
    ? 'One moment…'
    : view === 'recover'
      ? 'Set a new password'
      : view === 'restore'
        ? 'Sign in'
        : 'Turn it on';

  return (
    <Sheet title={title} onClose={onClose}>
      {step === 'code' ? (
        <>
          <p className="muted" style={{ margin: 0 }}>
            This is the only way back in if you ever forget your password. Nobody can reset it for
            you — not the app, not me. Save it somewhere that is not this phone.
          </p>
          <p className="cloud-code" aria-label="the code to write down">
            {recoveryCode}
          </p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn--primary" onClick={() => void saveCode()}>
              Save it
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                onDone?.('on');
                onClose();
              }}
            >
              I have written it down
            </button>
          </div>
        </>
      ) : (
        <>
          {view === 'on' && (
            <p className="muted" style={{ margin: 0 }}>
              Your entries are encrypted on this phone before they go anywhere. The password is what
              opens them, and it is used once — here. After this the app copies quietly in the
              background.
            </p>
          )}
          {view === 'restore' && (
            <p className="muted" style={{ margin: 0 }}>
              The username and password you set when you turned the cloud copy on. What comes back is
              added to whatever is already on this phone, never instead of it.
            </p>
          )}
          {view === 'recover' && (
            <p className="muted" style={{ margin: 0 }}>
              Your recovery code is the twenty-character code the app showed you once. Put in a new
              password below and your log comes back.
            </p>
          )}

          <div className="field">
            <label className="field__label" htmlFor="cloud-user">
              Username
            </label>
            <input
              id="cloud-user"
              className="input"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          {view === 'recover' && (
            <div className="field">
              <label className="field__label" htmlFor="cloud-code">
                Recovery code
              </label>
              <input
                id="cloud-code"
                className="input cloud-code__input"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                placeholder="ABCDE-FGHJK-LMNPQ-RSTUV"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label className="field__label" htmlFor="cloud-pass">
              {view === 'recover' ? 'New password' : 'Password'}
            </label>
            <input
              id="cloud-pass"
              className="input"
              type="password"
              autoComplete={view === 'on' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {view === 'on' && (
            <div className="field">
              <label className="field__label" htmlFor="cloud-pass2">
                Password again
              </label>
              <input
                id="cloud-pass2"
                className="input"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
          )}

          {error && (
            <p className="cloud-error" role="alert">
              <Icon name="info" size={16} /> {error}
            </p>
          )}

          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void submit()}
            disabled={cloudBusy || !username.trim() || password.length === 0}
            aria-busy={cloudBusy}
          >
            {busyLabel}
          </button>

          {/* The recovery button: in the sign-in sheet, because "I cannot get
              in" is exactly when nobody wants to go hunting for it. */}
          {view === 'restore' && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setError(null);
                setView('recover');
              }}
            >
              Forgot your password?
            </button>
          )}
          {view === 'recover' && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setError(null);
                setView('restore');
              }}
            >
              Back to signing in
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
