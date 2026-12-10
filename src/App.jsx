import { Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import AboutPage from './pages/AboutPage';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import RoleDashboard from './pages/RoleDashboard';
import PostsPage from './pages/PostsPage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import CommentsPage from './pages/CommentsPage';
import MessagesPage from './pages/MessagesPage';
import ProfilePage from './pages/ProfilePage';
import AdminManagePosts from './pages/admin/AdminManagePosts';
import AdminCreatePost from './pages/admin/AdminCreatePost';
import AdminUsers from './pages/admin/AdminUsers';
import AdminComments from './pages/admin/AdminComments';
import AdminMessages from './pages/admin/AdminMessages';
import AnnouncementsPage from './pages/admin/AnnouncementsPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/about" element={<AboutPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="/student/dashboard" element={<RoleDashboard role="student" />} />
          </Route>
          <Route element={<ProtectedRoute roles={['staff']} />}>
            <Route path="/staff/dashboard" element={<RoleDashboard role="staff" />} />
          </Route>
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/dashboard" element={<RoleDashboard role="admin" />} />
          </Route>

          <Route path="/posts" element={<PostsPage />} />
          <Route path="/posts/lost" element={<PostsPage initialFilter="LOST" />} />
          <Route path="/posts/found" element={<PostsPage initialFilter="FOUND" />} />
          <Route path="/posts/:id" element={<ItemDetailsPage />} />
          <Route path="/comments" element={<CommentsPage />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin/posts" element={<AdminManagePosts />} />
            <Route path="/admin/posts/new" element={<AdminCreatePost />} />
            <Route path="/admin/posts/:id/edit" element={<AdminCreatePost />} />
            <Route path="/admin/students" element={<AdminUsers role="student" />} />
            <Route path="/admin/staff" element={<AdminUsers role="staff" />} />
            <Route path="/admin/comments" element={<AdminComments />} />
            <Route path="/admin/messages" element={<AdminMessages />} />
            <Route path="/admin/announcements" element={<AnnouncementsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
