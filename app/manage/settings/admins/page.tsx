import { redirect } from 'next/navigation';

import { getAdminRole, requireAdminAuth } from '@/lib/auth/admin-auth';
import AdminPasswordManager from './components/AdminPasswordManager';

export default async function AdminsPage() {
    const admin = await requireAdminAuth();
    if (getAdminRole(admin) !== 'super_admin') redirect('/manage');

    return (
        <div className="container mx-auto px-4 py-8">
            <h1 className="mb-2 text-3xl font-bold">Admin passwords</h1>
            <p className="mb-6 text-[var(--text-secondary)]">Set a new password for another admin account.</p>
            <AdminPasswordManager />
        </div>
    );
}
