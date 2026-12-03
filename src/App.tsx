import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PublicWebsite } from './components/PublicWebsite';
import { AuthModal } from './components/AuthModal';
import { PortalWorkspace } from './components/PortalWorkspace';

function PropertyFlowApp() {
  const { user } = useAuth();
  const [surface, setSurface] = useState<'public' | 'workspace'>('public');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const activeSurface = user && surface === 'workspace' ? 'workspace' : 'public';

  return (
    <>
      {activeSurface === 'workspace' ? (
        <PortalWorkspace onBackToPublic={() => setSurface('public')} />
      ) : (
        <PublicWebsite
          isAuthenticated={Boolean(user)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenWorkspace={() => setSurface('workspace')}
        />
      )}

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          setAuthModalOpen(false);
          setSurface('workspace');
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <PropertyFlowApp />
    </AuthProvider>
  );
}
