import { Download, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';
import { signOutFirebase } from '../lib/firebase';
import type { UserAccount } from '../types';

interface AccountPageProps {
  user: UserAccount | null;
  onUserUpdated: (user: UserAccount | null) => void;
  onNavigate: (path: string) => void;
}

export function AccountPage({
  user,
  onUserUpdated,
  onNavigate,
}: AccountPageProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
          Account &amp; Data Sovereignty
        </h1>
        <p className="mt-3 text-sm text-[#5E5A53] dark:text-[#BFD2EA]">
          Sign in to inspect your account dossier, verify your address, export
          all stored records in JSON format, or permanently erase your account.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="mt-8 bg-[#161514] px-6 py-3 text-xs font-medium text-[#F7F4EE] dark:bg-[#F3F1EC] dark:text-[#102B54]"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleVerify = async () => {
    setVerifying(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await api.verifyEmail();
      onUserUpdated(res.user);
      setStatusMessage('Your email address has been verified.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setStatusMessage(null);
    try {
      const jsonText = await api.exportPersonalData();
      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'watchlistd-personal-data.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatusMessage(
        'Personal data ledger exported as watchlistd-personal-data.json.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Data export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await Promise.allSettled([api.logout(), signOutFirebase()]);
    } finally {
      onUserUpdated(null);
      onNavigate('/');
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    if (deleteConfirm.trim() !== 'DELETE') {
      setError('Type DELETE exactly to authorize permanent erasure.');
      return;
    }
    setDeleting(true);
    try {
      await api.deleteAccount(deleteConfirm.trim());
      await signOutFirebase().catch(() => {});
      onUserUpdated(null);
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account deletion failed.');
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 lg:px-10">
      <header className="flex flex-col gap-4 border-b border-[#DDD7CC] pb-8 sm:flex-row sm:items-end sm:justify-between dark:border-[#2B518A]">
        <div>
          <p className="font-mono-tabular text-xs tracking-[0.16em] text-[#8C6834] dark:text-[#E6C690]">
            Account Dossier
          </p>
          <h1 className="mt-2 font-editorial text-4xl font-medium text-[#161514] dark:text-[#F3F1EC]">
            {user.display_name}
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 border border-[#DDD7CC] px-4 py-2 text-xs font-medium text-[#161514] transition-colors hover:border-[#8C6834] dark:border-[#2B518A] dark:text-[#F3F1EC] dark:hover:border-[#E6C690]"
        >
          <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="mt-8 border border-[#A63A32]/50 bg-[#A63A32]/10 p-4 text-xs text-[#161514] dark:text-[#F3F1EC]"
        >
          {error}
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mt-8 border border-[#8C6834]/40 bg-[#EFECE5] p-4 text-xs text-[#161514] dark:border-[#E6C690]/40 dark:bg-[#17386A] dark:text-[#F3F1EC]"
        >
          {statusMessage}
        </div>
      )}

      <section
        aria-labelledby="profile-summary-heading"
        className="mt-10 border border-[#DDD7CC] bg-[#EFECE5] p-6 sm:p-8 dark:border-[#2B518A] dark:bg-[#17386A]"
      >
        <h2
          id="profile-summary-heading"
          className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
        >
          Member Record
        </h2>
        <dl className="mt-6 grid gap-6 sm:grid-cols-2 text-sm">
          <div>
            <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">Email</dt>
            <dd className="mt-1 font-medium text-[#161514] dark:text-[#F3F1EC]">
              {user.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
              Verification Status
            </dt>
            <dd className="mt-1 flex items-center gap-3">
              <span className="font-medium text-[#161514] dark:text-[#F3F1EC]">
                {user.email_verified_at ? 'Verified' : 'Unverified'}
              </span>
              {!user.email_verified_at && (
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={verifying}
                  className="inline-flex items-center gap-1.5 text-xs text-[#8C6834] underline underline-offset-4 dark:text-[#E6C690]"
                >
                  <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>{verifying ? 'Confirming…' : 'Confirm Email'}</span>
                </button>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
              Recorded Ratings
            </dt>
            <dd className="mt-1 font-mono-tabular font-medium text-[#161514] dark:text-[#F3F1EC]">
              {user.ratings_count}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5E5A53] dark:text-[#BFD2EA]">
              Established
            </dt>
            <dd className="mt-1 font-mono-tabular text-[#161514] dark:text-[#F3F1EC]">
              {user.created_at}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="data-export-heading"
        className="mt-10 border border-[#DDD7CC] bg-[#EFECE5] p-6 sm:p-8 dark:border-[#2B518A] dark:bg-[#17386A]"
      >
        <h2
          id="data-export-heading"
          className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
        >
          Data Portability (JSON Export)
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
          Exercise your right of access and portability at any time. This
          downloads a complete machine-readable archive of your account profile
          and every film rating recorded under your name.
        </p>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="mt-6 inline-flex items-center gap-2.5 bg-[#161514] px-5 py-3 text-xs font-medium text-[#F7F4EE] transition-colors hover:bg-[#2C2A28] disabled:opacity-50 dark:bg-[#F3F1EC] dark:text-[#102B54] dark:hover:bg-[#DDD7CC]"
        >
          <Download aria-hidden="true" className="h-4 w-4" />
          <span>{exporting ? 'Preparing archive…' : 'Export Personal Data (JSON)'}</span>
        </button>
      </section>

      <section
        aria-labelledby="account-erasure-heading"
        className="mt-10 border border-[#A63A32]/40 bg-[#A63A32]/5 p-6 sm:p-8"
      >
        <h2
          id="account-erasure-heading"
          className="font-editorial text-2xl font-medium text-[#161514] dark:text-[#F3F1EC]"
        >
          Permanent Account Erasure
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5E5A53] dark:text-[#BFD2EA]">
          This action is irreversible. Your user record, active sessions,
          password reset records, and every recorded rating are purged inside a
          single database transaction.
        </p>

        <form onSubmit={handleDeleteAccount} className="mt-6 max-w-sm space-y-4">
          <div>
            <label
              htmlFor="delete-confirmation"
              className="block text-xs font-medium text-[#161514] dark:text-[#F3F1EC]"
            >
              Type <span className="font-mono-tabular">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirmation"
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE"
              className="mt-2 w-full border border-[#DDD7CC] bg-[#F7F4EE] px-3.5 py-2.5 font-mono-tabular text-xs text-[#161514] dark:border-[#2B518A] dark:bg-[#102B54] dark:text-[#F3F1EC]"
            />
          </div>
          <button
            type="submit"
            disabled={deleting}
            className="inline-flex items-center gap-2 border border-[#A63A32] bg-[#A63A32] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            <span>
              {deleting ? 'Erasing records…' : 'Delete Account Permanently'}
            </span>
          </button>
        </form>
      </section>
    </div>
  );
}
