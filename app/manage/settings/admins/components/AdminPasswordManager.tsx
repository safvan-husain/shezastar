'use client';

import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

type Admin = { id: string; email: string; displayName: string; role: string };

export default function AdminPasswordManager() {
    const { showToast } = useToast();
    const [admins, setAdmins] = useState<Admin[]>([]);
    const [selectedId, setSelectedId] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const readResponse = useCallback(async (response: Response, method: 'GET' | 'PATCH', fallback: string) => {
        const body = await response.text();
        if (!response.ok) {
            showToast(fallback, 'error', { status: response.status, body, url: response.url, method });
            return null;
        }
        return JSON.parse(body);
    }, [showToast]);

    useEffect(() => {
        let active = true;
        fetch('/api/admin/admins')
            .then(async (response) => {
                const body = await readResponse(response, 'GET', 'Failed to load admins');
                if (active && body) setAdmins(body);
            })
            .catch((error) => showToast(error.message || 'Failed to load admins', 'error'))
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [readResponse, showToast]);

    async function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setSaving(true);
        try {
            const response = await fetch('/api/admin/admins', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adminId: selectedId, password }),
            });
            const body = await readResponse(response, 'PATCH', 'Failed to update password');
            if (!body) return;
            setPassword('');
            showToast(`Password updated for ${admins.find((item) => item.id === selectedId)?.email}`, 'success');
        } catch (error) {
            showToast(error instanceof Error ? error.message : 'Failed to update password', 'error');
        } finally {
            setSaving(false);
        }
    }

    return (
        <form onSubmit={submit} className="max-w-xl space-y-5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
            <label className="block space-y-2">
                <span className="font-medium">Admin account</span>
                <select className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3 text-[var(--text-primary)]" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} required disabled={loading || admins.length === 0}>
                    <option value="">{loading ? 'Loading admins…' : admins.length ? 'Select an admin' : 'No other admin accounts'}</option>
                    {admins.map((admin) => <option key={admin.id} value={admin.id}>{admin.displayName ? `${admin.displayName} — ` : ''}{admin.email} ({admin.role})</option>)}
                </select>
            </label>
            <label className="block space-y-2">
                <span className="font-medium">New password</span>
                <input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3 text-[var(--text-primary)]" />
            </label>
            <Button type="submit" disabled={saving || loading || !selectedId}>{saving ? 'Updating…' : 'Update password'}</Button>
        </form>
    );
}
