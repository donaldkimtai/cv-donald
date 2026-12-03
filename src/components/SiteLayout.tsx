import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import ScrollToTop from './ScrollToTop'
import FloatingChat from './FloatingChat'
import ChatProvider from '../chat/ChatProvider'

export default function SiteLayout() {
  return (
    <ChatProvider>
      <Navbar />
      <main className="min-h-[calc(100vh-4rem)]">
        <ScrollToTop>
          <Suspense
            fallback={
              <div className="container-page py-32 text-center text-fg-muted">Loading…</div>
            }
          >
            <Outlet />
          </Suspense>
        </ScrollToTop>
      </main>
      <Footer />
      <FloatingChat />
    </ChatProvider>
  )
}
