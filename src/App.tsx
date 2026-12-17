import { useEffect, useState } from "react"
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom"
import { Footer } from "@/components/Footer"
import { Navbar } from "@/components/Navbar"
import { Shortcuts } from "@/components/Shortcuts"
import { TerminalDialog } from "@/components/TerminalDialog"
import { I18nProvider } from "@/context/i18n"
import { ThemeProvider } from "@/context/theme"
import { ArchivesPage } from "@/pages/ArchivesPage"
import { CaseStudyPage } from "@/pages/CaseStudyPage"
import { ContactPage } from "@/pages/ContactPage"
import { CrimeScenePage } from "@/pages/CrimeScenePage"
import { CvPage } from "@/pages/CvPage"
import { HomePage } from "@/pages/HomePage"
import { InvestigationsPage } from "@/pages/InvestigationsPage"
import { NotFoundPage } from "@/pages/NotFoundPage"
import { ProjectsPage } from "@/pages/ProjectsPage"

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Layout() {
  const [terminalOpen, setTerminalOpen] = useState(false)
  const { pathname } = useLocation()
  const immersive = pathname === "/"

  // Le hub « terminal » de la scène 3D ouvre le terminal via cet événement.
  useEffect(() => {
    const onOpen = () => setTerminalOpen(true)
    window.addEventListener("mb:open-terminal", onOpen)
    return () => window.removeEventListener("mb:open-terminal", onOpen)
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <ScrollToTop />
      {!immersive && <Navbar onOpenTerminal={() => setTerminalOpen(true)} />}
      <main key={pathname} className="page-enter relative z-10 flex-1">
        <Routes>
          <Route path="/" element={<CrimeScenePage />} />
          <Route path="/profil" element={<HomePage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/investigations" element={<InvestigationsPage />} />
          <Route
            path="/investigations/epitech-leak-jan2026"
            element={<CaseStudyPage />}
          />
          <Route path="/cv" element={<CvPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/archives" element={<ArchivesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      {!immersive && <Footer />}
      <Shortcuts />
      <TerminalDialog open={terminalOpen} onOpenChange={setTerminalOpen} />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  )
}
