import { randomBytes } from 'node:crypto';

import { hashAdminPassword } from '@/lib/auth/admin-auth-core';
import type { AdminDocument } from '@/lib/auth/admin-auth-core';
import { getCollection, ObjectId } from '@/lib/db/mongo-client';

export async function listOtherAdmins(currentAdminId: string) {
    const records = await (await getCollection<AdminDocument>('admins'))
        .find({}, { projection: { email: 1, displayName: 1, role: 1 } })
        .sort({ createdAt: 1 })
        .toArray();
    return records
        .filter((item) => item._id.toString() !== currentAdminId)
        .map((item) => ({
            id: item._id.toString(),
            email: item.email,
            displayName: item.displayName || '',
            role: item.role || 'super_admin',
        }));
}

export async function changeAdminPassword(adminId: string, password: string) {
    if (!ObjectId.isValid(adminId)) return false;
    const salt = randomBytes(16).toString('hex');
    const result = await (await getCollection<AdminDocument>('admins')).updateOne(
        { _id: new ObjectId(adminId) },
        {
            $set: { passwordHash: hashAdminPassword(password, salt), salt, updatedAt: new Date() },
            $inc: { sessionVersion: 1 },
        },
    );
    return result.matchedCount === 1;
}
