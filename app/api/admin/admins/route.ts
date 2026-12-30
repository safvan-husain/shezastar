import { NextResponse } from 'next/server';
import { z } from 'zod';

import { requireAdminApiAuth } from '@/lib/auth/admin-auth';
import { SUPER_ADMIN_ROLES } from '@/lib/auth/admin-permissions';
import { changeAdminPassword, listOtherAdmins } from '@/lib/admins/admin-management.service';
import { AppError } from '@/lib/errors/app-error';
import { withRequestLogging } from '@/lib/logging/request-logger';

const ChangePasswordSchema = z.object({
    adminId: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid admin ID').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters long'),
});

async function GETHandler() {
    try {
        const actor = await requireAdminApiAuth({ roles: [...SUPER_ADMIN_ROLES] });
        return NextResponse.json(await listOtherAdmins(actor._id.toString()));
    } catch (error) {
        if (error instanceof Error && error.message === 'NEXT_REDIRECT') throw error;
        return NextResponse.json({ message: 'Unable to load admin accounts' }, { status: error instanceof AppError ? error.status : 500 });
    }
}

async function PATCHHandler(req: Request) {
    try {
        const actor = await requireAdminApiAuth({ roles: [...SUPER_ADMIN_ROLES] });
        const parsed = ChangePasswordSchema.safeParse(await req.json());
        if (!parsed.success) {
            return NextResponse.json({ message: parsed.error.issues[0]?.message || 'Invalid request' }, { status: 400 });
        }
        const { adminId, password } = parsed.data;
        if (adminId === actor._id.toString()) return NextResponse.json({ message: 'Select another admin account' }, { status: 400 });
        if (!await changeAdminPassword(adminId, password)) return NextResponse.json({ message: 'Admin account not found' }, { status: 404 });
        return NextResponse.json({ message: 'Admin password updated' });
    } catch (error) {
        if (error instanceof Error && error.message === 'NEXT_REDIRECT') throw error;
        return NextResponse.json({ message: 'Unable to update admin password' }, { status: error instanceof AppError ? error.status : 500 });
    }
}

export const GET = withRequestLogging(GETHandler);
export const PATCH = withRequestLogging(PATCHHandler);
