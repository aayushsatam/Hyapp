import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AddContactModal } from './components/shared/AddContactModal';
import { CallModal } from './components/shared/CallModal';
import { FilePreviewModal } from './components/shared/FilePreviewModal';
import { KeySetupGate } from './components/shared/KeySetupGate';
import { GlobalSearchModal } from './components/shared/GlobalSearchModal';
import { NewChatModal } from './components/shared/NewChatModal';
import { NewGroupModal } from './components/shared/NewGroupModal';
import { ToastContainer } from './components/shared/ToastContainer';

import { useDeviceType } from './hooks/useDeviceType';
import { useKeyboardViewport } from './hooks/useKeyboardViewport';



import { AppProvider, useApp } from './store/AppContext';

const DesktopApp = lazy(() => import('./desktop/DesktopApp').then((m) => ({ default: m.DesktopApp })));

const MobileApp = lazy(() => import('./mobile/MobileApp').then((m) => ({ default: m.MobileApp })));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));

const AuthFlow = lazy(() => import('./pages/auth/AuthFlow').then((m) => ({ default: m.AuthFlow })));

const AppShell: React.FC = () => {
  const { auth } = useApp();
  const deviceType = useDeviceType();
  useKeyboardViewport();

  return (
    <>
      <Suspense fallback={<div className="fixed inset-0 bg-[var(--cf-bg)]" />}>
      {!auth.isAuthenticated ? (
        <AuthFlow />
      ) : auth.user?.isAdmin ? (
        <AdminDashboard />
      ) : deviceType === 'desktop' ? (
        <DesktopApp />
      ) : (
        <MobileApp />
      )}
      </Suspense>

      {/* Global shared overlays */}
      <GlobalSearchModal />
      <NewChatModal />
      <NewGroupModal />
      <AddContactModal />
      <FilePreviewModal />
      <CallModal />
      <KeySetupGate />
      <ToastContainer />
    </>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/" element={<AppShell />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
