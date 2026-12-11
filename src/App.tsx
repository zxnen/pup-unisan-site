import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import RequireAuth from './components/RequireAuth'
import { AuthProvider } from './lib/auth'
import Account from './pages/Account'
import Admission from './pages/Admission'
import AllArticles from './pages/AllArticles'
import Announcements from './pages/Announcements'
import ArticleDetail from './pages/ArticleDetail'
import Articles from './pages/Articles'
import Contact from './pages/Contact'
import Dashboard from './pages/Dashboard'
import Faculty from './pages/Faculty'
import FacultyProfile from './pages/FacultyProfile'
import Home from './pages/Home'
import Login from './pages/Login'
import ManageAccounts from './pages/ManageAccounts'
import ManageAnnouncements from './pages/ManageAnnouncements'
import ManageFaculty from './pages/ManageFaculty'
import ManageInquiries from './pages/ManageInquiries'
import ManagePrograms from './pages/ManagePrograms'
import LogReview from './pages/LogReview'
import ModerateComments from './pages/ModerateComments'
import SiteSettingsPage from './pages/SiteSettings'
import MyArticles from './pages/MyArticles'
import MyProfile from './pages/MyProfile'
import NotFound from './pages/NotFound'
import Onboarding from './pages/Onboarding'
import Privacy from './pages/Privacy'
import Programs from './pages/Programs'
import ProgramDetail from './pages/ProgramDetail'
import Students from './pages/Students'
import { ThemeProvider } from './theme/ThemeContext'
import { AppearanceProvider } from './lib/appearance'

export default function App() {
  return (
    <AppearanceProvider>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="programs" element={<Programs />} />
              <Route path="programs/:id" element={<ProgramDetail />} />
              <Route path="announcements" element={<Announcements />} />
              <Route path="articles" element={<Articles />} />
              <Route path="articles/:id" element={<ArticleDetail />} />
              <Route path="faculty" element={<Faculty />} />
              <Route path="faculty/:id" element={<FacultyProfile />} />
              <Route path="students" element={<Students />} />
              <Route path="admission" element={<Admission />} />
              <Route path="contact" element={<Contact />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="login" element={<Login />} />
              <Route
                path="onboarding"
                element={
                  <RequireAuth>
                    <Onboarding />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard"
                element={
                  <RequireAuth>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/account"
                element={
                  <RequireAuth>
                    <Account />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/profile"
                element={
                  <RequireAuth>
                    <MyProfile />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/articles"
                element={
                  <RequireAuth>
                    <MyArticles />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/comments"
                element={
                  <RequireAuth>
                    <ModerateComments />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/accounts"
                element={
                  <RequireAuth roles={['admin']}>
                    <ManageAccounts />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/programs"
                element={
                  <RequireAuth roles={['admin']}>
                    <ManagePrograms />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/announcements"
                element={
                  <RequireAuth roles={['admin', 'lead_manager', 'manager']}>
                    <ManageAnnouncements />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/faculty"
                element={
                  <RequireAuth roles={['admin']}>
                    <ManageFaculty />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/inquiries"
                element={
                  <RequireAuth roles={['admin', 'lead_manager', 'manager']}>
                    <ManageInquiries />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/all-articles"
                element={
                  <RequireAuth roles={['admin']}>
                    <AllArticles />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/settings"
                element={
                  <RequireAuth roles={['admin']}>
                    <SiteSettingsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="dashboard/logs"
                element={
                  <RequireAuth roles={['admin']}>
                    <LogReview />
                  </RequireAuth>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
    </AppearanceProvider>
  )
}
