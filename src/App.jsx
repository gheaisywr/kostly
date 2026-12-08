/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useState } from 'react';
import { AuthScreen } from './components/auth/AuthScreen';
import { ErrorBoundary, ToastProvider } from './components/common/UIPrimitives';
import { LandingPage } from './components/landing/LandingPage';
import { OwnerPortal } from './components/owner/OwnerPortal';
import { TenantPortal } from './components/tenant/TenantPortal';
import { fetchCurrentSessionUser, signOutSession } from './services/kosService';

function AppShell() {
  const [session, setSession] = useState(null);
  const [previewTenant, setPreviewTenant] = useState(null);
  const [unauthView, setUnauthView] = useState('landing');
  const [authInitialTab, setAuthInitialTab] = useState('login');

  const handleRefreshIdentity = useCallback(async () => {
    try {
      const updated = await fetchCurrentSessionUser();
      setSession(updated);
    } catch {
      signOutSession();
      setSession(null);
      setPreviewTenant(null);
    }
  }, []);

  const handleSignOut = async () => {
    setPreviewTenant(null);
    signOutSession();
    setSession(null);
    setUnauthView('landing');
  };

  if (session?.role === 'owner') {
    if (previewTenant) {
      return (
        <TenantPortal
          penghuni={previewTenant}
          isOwnerPreview
          onExitPreview={() => setPreviewTenant(null)}
          onSignOut={handleSignOut}
          onRefreshIdentity={handleRefreshIdentity}
        />
      );
    }

    return (
      <OwnerPortal
        ownerProfile={session.ownerProfile}
        onRefreshProfile={handleRefreshIdentity}
        onPreviewTenant={(p) => setPreviewTenant(p)}
        onSignOut={handleSignOut}
      />
    );
  }

  if (session?.role === 'tenant' && session.penghuni) {
    return (
      <TenantPortal
        penghuni={session.penghuni}
        akun={session.akun}
        onSignOut={handleSignOut}
        onRefreshIdentity={handleRefreshIdentity}
      />
    );
  }

  if (unauthView === 'landing') {
    return (
      <LandingPage
        onEnterAuth={(targetTab) => {
          setAuthInitialTab(targetTab);
          setUnauthView('auth');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  return (
    <AuthScreen
      initialTab={authInitialTab}
      onBackToHome={() => {
        setUnauthView('landing');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onAuthSuccess={(nextSession) => {
        setPreviewTenant(null);
        setSession(nextSession);
      }}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </ErrorBoundary>
  );
}
