'use client';

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, LogIn, UserPlus } from 'lucide-react';
import type { AuthUserDto } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { authClient } from '@/lib/api/planner-client';

export function AuthPanel({
  dictionary,
  onAuthenticated,
}: {
  dictionary: Dictionary;
  onAuthenticated: (user: AuthUserDto) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    const result =
      mode === 'login'
        ? await authClient.login(email, password)
        : await authClient.register({
            email,
            password,
            displayName,
            ...(username.trim() ? { username: username.trim() } : {}),
          });

    setSubmitting(false);

    if (!result.ok) {
      if (result.status === 429) {
        setErrorMsg(dictionary.auth.rateLimitError);
      } else if (result.status === 401) {
        setErrorMsg(dictionary.auth.invalidCredsError);
      } else if (result.status === 409) {
        setErrorMsg(dictionary.auth.conflictError);
      } else {
        setErrorMsg(result.message);
      }
      return;
    }

    onAuthenticated(result.data);
  };

  return (
    <div className="mx-auto max-w-lg rounded-md border border-border bg-surface p-6 sm:p-8">
      <div className="mb-6 space-y-2">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-surface-subtle text-primary">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="text-xl font-semibold text-primary">{dictionary.auth.signInBenefitTitle}</h2>
        <p className="text-sm leading-relaxed text-muted">{dictionary.auth.signInBenefitBody}</p>
      </div>

      <div
        role="tablist"
        aria-label={dictionary.auth.signInTab}
        className="mb-6 grid grid-cols-2 gap-1 rounded-sm border border-border bg-background p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          onClick={() => {
            setMode('login');
            setErrorMsg(null);
          }}
          className={`min-h-10 rounded-sm text-sm font-semibold transition-colors ${
            mode === 'login' ? 'bg-primary text-surface' : 'text-foreground hover:bg-surface-subtle'
          }`}
        >
          {dictionary.auth.signInTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          onClick={() => {
            setMode('register');
            setErrorMsg(null);
          }}
          className={`min-h-10 rounded-sm text-sm font-semibold transition-colors ${
            mode === 'register'
              ? 'bg-primary text-surface'
              : 'text-foreground hover:bg-surface-subtle'
          }`}
        >
          {dictionary.auth.registerTab}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' ? (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-semibold text-foreground"
              >
                {dictionary.auth.displayNameLabel}
              </label>
              <input
                id="auth-display-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
                className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block text-xs font-semibold text-foreground"
              >
                {dictionary.auth.usernameLabel}{' '}
                <span className="font-normal text-muted">({dictionary.auth.optionalLabel})</span>
              </label>
              <input
                id="auth-username"
                type="text"
                minLength={3}
                maxLength={64}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
              />
            </div>
          </>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="auth-email" className="block text-xs font-semibold text-foreground">
            {dictionary.auth.emailLabel}
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="min-h-11 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm text-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="auth-password" className="block text-xs font-semibold text-foreground">
            {dictionary.auth.passwordLabel}
          </label>
          <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={mode === 'register' ? 12 : 1}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              aria-describedby={mode === 'register' ? 'auth-password-hint' : undefined}
              className="min-h-11 w-full rounded-sm border border-border-strong bg-surface pl-3 pr-11 text-sm text-foreground"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? dictionary.auth.hidePassword : dictionary.auth.showPassword
              }
              className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted hover:bg-surface-subtle hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {mode === 'register' ? (
            <p id="auth-password-hint" className="text-xs text-muted">
              {dictionary.auth.passwordHint}
            </p>
          ) : null}
        </div>

        {errorMsg ? (
          <div
            role="alert"
            className="rounded-sm border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-fg"
          >
            {errorMsg}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-surface transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {mode === 'login' ? (
            <LogIn className="h-4 w-4" aria-hidden="true" />
          ) : (
            <UserPlus className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {submitting
              ? dictionary.auth.signingIn
              : mode === 'login'
                ? dictionary.auth.signInButton
                : dictionary.auth.registerButton}
          </span>
        </button>
      </form>
    </div>
  );
}
