/**
 * Routes. The shell (header, demo banner, theme) wraps every page, and a signed-in session
 * is restored once at boot rather than by each page.
 */

import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Header } from '@/components/Header'
import { ImageLightboxModal } from '@/components/ImageLightboxModal'
import { LocationPromptModal } from '@/components/LocationPromptModal'
import { Navigation } from '@/components/Navigation'
import { OnboardingOverlay } from '@/components/OnboardingOverlay'
import { StoryTourModal } from '@/components/StoryTourModal'
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt'
import { RequireAuthModal } from '@/components/RequireAuthModal'
import { UndoToast } from '@/components/UndoToast'
import VoiceAssistant from '@/components/VoiceAssistant'
import { registerServiceWorker, syncPushSubscription } from '@/lib/push'
import { useLocationStore } from '@/store/locationStore'
import { ActivityPage } from '@/pages/ActivityPage'
import { AgentPage } from '@/pages/AgentPage'
import { JobDetailPage } from '@/pages/JobDetailPage'
import { JobRoomPage } from '@/pages/JobRoomPage'
import { JobsPage } from '@/pages/JobsPage'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { MapPage } from '@/pages/MapPage'
import { MessagesPage } from '@/pages/MessagesPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { PublicProfilePage } from '@/pages/PublicProfilePage'
import { JudgesPage } from '@/pages/JudgesPage'
import { ServiceDetailPage } from '@/pages/ServiceDetailPage'
import { ServicesPage } from '@/pages/ServicesPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { useAuthStore } from '@/store/authStore'

export function App() {
  const bootstrap = useAuthStore((state) => state.bootstrap)
  const status = useAuthStore((state) => state.status)
  const location = useLocation()
  const isLanding = location.pathname === '/'
  const isAgent = location.pathname.startsWith('/agent')

  const isSignedIn = status === 'signed-in'
  const ALLOWED_VOICE_PATHS = ['/services', '/jobs', '/map', '/profile']
  const isAllowedVoicePath =
    ALLOWED_VOICE_PATHS.some(
      (p) => location.pathname === p || location.pathname.startsWith(`${p}/`)
    ) && !location.pathname.startsWith('/u/')

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    void registerServiceWorker()
    // Read once for a fast first paint, then follow the device so the pin moves with the
    // person rather than sitting where they were when the app opened.
    void useLocationStore.getState().syncWithDeviceIfPermitted().then(() => {
      useLocationStore.getState().startWatching()
    })
    return () => useLocationStore.getState().stopWatching()
  }, [])

  useEffect(() => {
    if (isSignedIn) {
      void syncPushSubscription()
    }
  }, [isSignedIn])

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <Navigation />
      <Header />
      <OnboardingOverlay />
      <StoryTourModal />
      {isSignedIn && isAllowedVoicePath && <VoiceAssistant />}
      <ImageLightboxModal />
      <RequireAuthModal />
      <LocationPromptModal />
      <PwaInstallPrompt />
      <UndoToast />
      <main className="flex-1 lg:pl-24 pb-20 lg:pb-0">
        <ErrorBoundary resetKey={location.pathname}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/:jobId" element={<JobDetailPage />} />
            <Route path="/jobs/:jobId/room" element={<JobRoomPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/:serviceId" element={<ServiceDetailPage />} />
            <Route path="/u/:username" element={<PublicProfilePage />} />
              <Route path="/judges" element={<JudgesPage />} />
            <Route path="/providers" element={<Navigate to="/services" replace />} />
            <Route path="/agent" element={<AgentPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/activity" element={<ActivityPage />} />
            <Route path="/trust" element={<Navigate to="/activity" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {!isLanding && !isAgent && (
        <footer className="border-t border-line px-4 py-6 lg:pl-28 mb-16 lg:mb-0">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-muted">
            <div className="flex items-center gap-4">
              <span>ProxID. Local work, verified people.</span>
              <a href="/activity" className="hover:text-ink underline underline-offset-4">
                Article 12 Audit Trail
              </a>
            </div>
            <span>Verified by Concordium.</span>
          </div>
        </footer>
      )}
    </div>
  )
}
