import { NextResponse } from 'next/server';
import { getNotifications } from '@/services/notificaciones';

export const dynamic = 'force-dynamic';

export async function GET() {
  const notifications = await getNotifications();

  return NextResponse.json(
    { notifications, generatedAt: new Date().toISOString() },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
