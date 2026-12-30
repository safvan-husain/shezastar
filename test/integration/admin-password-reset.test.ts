import { createHmac } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { GET, PATCH } from '@/app/api/admin/admins/route';
import { createAdminSessionToken, hashAdminPassword, verifyAdminPassword } from '@/lib/auth/admin-auth';
import { getCollection, ObjectId } from '../test-db';

let cookie: string;
vi.mock('next/headers', () => ({
    cookies: async () => ({ get: () => ({ value: cookie }) }),
}));

it('revokes only the reset admin’s sessions, including legacy cookies', async () => {
    const secret = 'test-session-secret';
    vi.stubEnv('ADMIN_SESSION_SECRET', secret);
    const admins = await getCollection('admins');
    const actor = {
        _id: new ObjectId('abcdefabcdefabcdefabcdef'),
        email: 'actor@example.com',
        role: 'super_admin' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
        salt: 'test-salt',
        passwordHash: hashAdminPassword('old-password', 'test-salt'),
    };
    const target = { ...actor, _id: new ObjectId(), email: 'target@example.com' };
    await admins.insertMany([actor, target]);

    const url = 'http://localhost/api/admin/admins';
    const reset = (adminId: string) => PATCH(new Request(url, {
        method: 'PATCH',
        body: JSON.stringify({ adminId, password: 'new-password' }),
    }));
    const status = async (token: string) => {
        cookie = token;
        return (await GET(new Request(url))).status;
    };
    const payload = `${target._id}:${Date.now() + 60000}`;
    const signature = createHmac('sha256', secret).update(payload).digest('hex');
    const legacy = Buffer.from(`${payload}:${signature}`).toString('base64');
    const current = createAdminSessionToken(target);
    const actorToken = createAdminSessionToken(actor);

    expect(await status(legacy)).toBe(200);
    expect(await status(current)).toBe(200);
    expect(await status(actorToken)).toBe(200);
    expect((await reset(actor._id.toHexString().toUpperCase())).status).toBe(400);
    expect((await reset(target._id.toHexString())).status).toBe(200);
    expect(await status(legacy)).toBe(401);
    expect(await status(current)).toBe(401);
    expect(await status(actorToken)).toBe(200);

    const updated = await admins.findOne<typeof target>({ _id: target._id });
    expect(verifyAdminPassword('old-password', updated!)).toBe(false);
    expect(verifyAdminPassword('new-password', updated!)).toBe(true);
    expect(await status(createAdminSessionToken(updated!))).toBe(200);
});
