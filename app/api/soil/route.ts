import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// 1. Menerima data dari ESP32 (HTTP POST)
export async function POST(request: Request) {
  const deviceKey = request.headers.get('x-device-key');
  if (deviceKey !== process.env.DEVICE_KEY) {
    return NextResponse.json({ error: 'Kunci salah' }, { status: 401 });
  }

  const body = await request.json();
  const { deviceId, value } = body;

  const { error } = await supabase
    .from('soil_readings')
    .insert([{ device_id: deviceId, value: Number(value) }]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ status: 'Berhasil disimpan' }, { status: 200 });
}

// 2. Mengirim data ke tampilan dashboard PC/Android (HTTP GET)
export async function GET() {
  const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('soil_readings')
    .select('*')
    .gte('created_at', twelveHoursAgo)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}