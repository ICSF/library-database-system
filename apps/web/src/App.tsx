import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/useAuth';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { Login } from './pages/Login';
import { Portal } from './pages/Portal';
import { AddMember } from './pages/members/AddMember';
import { EditMember } from './pages/members/EditMember';
import { MemberSearch } from './pages/members/MemberSearch';
import { ItemSearch } from './pages/items/ItemSearch';
import { ViewItem } from './pages/items/ViewItem';

import { RootLayout } from './layouts/RootLayout';
import { PortalLayout } from './layouts/PortalLayout';
import { EditItem } from './pages/items/EditItem';
import { AddItem } from './pages/items/AddItem';
import { LoanItem } from './pages/loans/LoanItem';
import { ViewLoans } from './pages/loans/ViewLoans';
import { OverdueReminders } from './pages/loans/OverdueReminders';
import { EmailTemplates } from './pages/admin/EmailTemplates';

// Route table - The /portal branch is nested within its own index route so that
// future pages become covered under it and by the one ProtectedRoute
function App() {
  const { profile } = useAuth();
  const isHead = profile?.isHead;

  return (
    <Routes>
      <Route path="/" element={<RootLayout />}>
        <Route index element={<Navigate to="/login" replace />} />
        <Route path="login" element={<Login />} />
        <Route
          path="portal"
          element={
            <ProtectedRoute>
              <PortalLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Portal />} />
          <Route path="members/add" element={<AddMember />} />
          <Route path="members/search" element={<MemberSearch />} />
          <Route path="members/edit/:memberId" element={<EditMember />} />
          <Route path="items/search" element={<ItemSearch />} />
          <Route path="items/view/:itemId" element={<ViewItem />} />
          {isHead && <Route path="items/edit/:itemId" element={<EditItem />} />}
          {isHead && <Route path="items/add" element={<AddItem />} />}
          {isHead && (
            <Route
              path="loans/overdue-reminders"
              element={<OverdueReminders />}
            />
          )}
          {isHead && (
            <Route path="admin/email-templates" element={<EmailTemplates />} />
          )}
          <Route path="items/loan/:itemId" element={<LoanItem />} />
          <Route path="loans/search" element={<ViewLoans />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
