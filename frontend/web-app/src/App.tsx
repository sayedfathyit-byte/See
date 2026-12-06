import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppPermissionOnboarding } from './components/AppPermissionOnboarding';
import { NotificationNavigationBridge } from './components/NotificationNavigationBridge';

const RoomsPage = lazy(() => import('./pages/RoomsPage'));
const RoomPage = lazy(() => import('./pages/RoomPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <NotificationNavigationBridge />
        <AppPermissionOnboarding />
        <Suspense fallback={<div className="min-h-screen grid place-items-center bg-[#e5e7e6] text-slate-700 dark:bg-[#03111e] dark:text-slate-200" dir="rtl">جاري تحميل الشات...</div>}>
          <Routes>
            <Route path="/" element={<RoomsPage />} />
            <Route path="/rooms/:id" element={<RoomPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
