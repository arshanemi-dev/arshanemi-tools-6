'use client';

import { useEffect, useState } from 'react';
import { clearAuthTokens, isLoggedIn, authFetch } from '@/lib/tokenStore';
import { useStoredUser } from '@/lib/useStoredUser';
import { getHubMode } from '@/lib/research/apiClient';
import DashboardTopbar from '@/components/dashboard/DashboardTopbar';
import DailyHistoryPage from './DailyHistoryPage';
import NewSearchPage from './NewSearchPage';
import MyEntriesPage from './MyEntriesPage';

const PAGES = { daily: DailyHistoryPage, 'new-search': NewSearchPage, 'my-entries': MyEntriesPage };

const HEADER_HIDDEN = process.env.NEXT_PUBLIC_IS_Header_Hide === 'true';

// Client shell (tools-5's ProfitLossShell): the topbar session, then the
// page — `page` = 'daily' (home, Daily History) | 'my-entries' (My Entries
// — any signed-in user's own list) | 'new-search' (the master admin's; it
// checks the role with the server before showing anything).
export default function ResearchShell({ page = 'daily' }) {
  const Page = PAGES[page] || DailyHistoryPage;
  const storedUser = useStoredUser(); // undefined until hydrated
  const [profile, setProfile] = useState(null);
  const user = storedUser && profile ? { ...storedUser, ...profile } : storedUser;
  // No-login mode (the free hub, for now — lib/research/guest.js): the
  // server answers as one shared user, so the pages work without logging in.
  // undefined = not known yet · null = login needed · e.g. 'freelax_1'.
  const [guest, setGuest] = useState(undefined);

  useEffect(() => {
    let live = true;
    getHubMode().then((res) => {
      if (!live) return;
      const shared = res.ok && res.data.guest ? res.data.guest : null;
      setGuest(shared);
      // The profile only matters when each user logs in. In no-login mode a
      // failing /api/auth/me would just pop the login window for nothing.
      if (shared || !isLoggedIn()) return;
      authFetch('/api/auth/me')
        .then((r) => (r.ok ? r.json() : null))
        .then((p) => live && p && setProfile(p))
        .catch(() => {});
    });
    return () => { live = false; };
  }, []);

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      clearAuthTokens();
      window.location.href = '/product-research';
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-surface">
      {!HEADER_HIDDEN && <DashboardTopbar user={user} onLogout={handleLogout} />}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {user !== undefined && guest !== undefined && <Page signedIn={!!user || !!guest} />}
      </div>
    </div>
  );
}
