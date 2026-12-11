import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const deviceId = searchParams.get("device_id");

  let query = supabase
    .from("soil_readings")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (deviceId) {
    query = query.eq("device_id", deviceId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const incomingKey = req.headers.get("x-device-key") || body.deviceKey;
    const validKeys = [process.env.DEVICE_KEY, process.env.DASH_KEY].filter(
      Boolean
    );

    if (validKeys.length > 0 && !validKeys.includes(incomingKey)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const device_id = String(
      body.device_id ?? body.deviceId ?? "esp32-demo-12345"
    );
    const rawValue = body.value ?? body.moisture ?? body.soil ?? body.humidity;
    const value = Number(rawValue);

    if (rawValue === undefined || rawValue === null || Number.isNaN(value)) {
      return NextResponse.json(
        { error: "Nilai sensor tidak valid", received: body },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("soil_readings")
      .insert([{ device_id, value }])
      .select();

    if (error) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}