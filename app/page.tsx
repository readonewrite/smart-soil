"use client";

import React, { useState, useEffect } from "react";
import { Leaf, Check, Bell, Sliders } from "lucide-react";

interface Reading {
  id: number;
  device_id: string;
  value: number;
  created_at: string;
}

const DEVICE_ID = process.env.NEXT_PUBLIC_DEVICE_ID || "esp32-demo-12345";
const POLL_MS = 4000;
const ONLINE_WINDOW_MS = 20000;

export default function SmartSoilDashboard() {
  const [readings, setReadings] = useState<Reading[]>([]);
  // Default FALSE agar langsung masuk ke pembacaan ESP32 asli (Live)
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simulatedValue, setSimulatedValue] = useState<number>(27);
  const [threshold, setThreshold] = useState<number>(44);
  const [notifEnabled, setNotifEnabled] = useState<boolean>(true);
  const [wateredToast, setWateredToast] = useState<boolean>(false);
  const [lastUpdate, setLastUpdate] = useState<string>("--.--");
  const [nowTime, setNowTime] = useState<number>(Date.now());

  const fetchRealData = async () => {
    try {
      const res = await fetch(
        `/api/soil?device_id=${encodeURIComponent(DEVICE_ID)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const rawData: Reading[] = await res.json();
        const filtered = Array.isArray(rawData)
          ? rawData
              .filter((r) => !r.device_id || r.device_id === DEVICE_ID)
              .sort(
                (a, b) =>
                  new Date(a.created_at).getTime() -
                  new Date(b.created_at).getTime()
              )
          : [];

        setReadings(filtered);
        if (filtered.length > 0) {
          const latest = new Date(filtered[filtered.length - 1].created_at);
          setLastUpdate(
            latest.toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })
          );
        }
      }
    } catch (err) {
      console.error("Gagal mengambil data:", err);
    }
  };

  useEffect(() => {
    fetchRealData();

    // Update waktu saat ini tiap 1 detik untuk mengecek apakah ESP32 terputus
    const clockTimer = setInterval(() => {
      setNowTime(Date.now());
    }, 1000);

    // Ambil data baru sesuai interval POLL_MS (4000 ms)
    const dataInterval = setInterval(() => {
      if (isSimulating) {
        setSimulatedValue((prev) => {
          const delta = Math.floor(Math.random() * 5) - 2;
          return Math.min(100, Math.max(10, prev + delta));
        });
        const now = new Date();
        setLastUpdate(
          now.toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } else {
        fetchRealData();
      }
    }, POLL_MS);

    return () => {
      clearInterval(clockTimer);
      clearInterval(dataInterval);
    };
  }, [isSimulating]);

  // Cek apakah data terakhir masuk dalam rentang ONLINE_WINDOW_MS (20000 ms)
  const latestReading =
    readings.length > 0 ? readings[readings.length - 1] : null;
  const isEspConnected =
    latestReading !== null &&
    nowTime - new Date(latestReading.created_at).getTime() <= ONLINE_WINDOW_MS;

  const isOnline = isSimulating ? true : isEspConnected;

  // Data aktif (Live ESP32 vs Simulasi)
  const simHistory = [32, 35, 38, 41, 44, 40, 36, 33, 30, 29, 28, simulatedValue];
  const activeHistory = isSimulating
    ? simHistory
    : readings.length > 0
    ? readings.slice(-12).map((r) => r.value)
    : [];

  const currentMoisture = isSimulating
    ? simulatedValue
    : latestReading
    ? latestReading.value
    : 0;

  const minVal = activeHistory.length > 0 ? Math.min(...activeHistory) : 0;
  const maxVal = activeHistory.length > 0 ? Math.max(...activeHistory) : 0;
  const avgVal =
    activeHistory.length > 0
      ? Math.round(
          activeHistory.reduce((a, b) => a + b, 0) / activeHistory.length
        )
      : 0;

  const isDry = currentMoisture < threshold;

  // Kalkulasi lingkaran SVG
  const radius = 88;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (currentMoisture / 100) * circumference;

  // Kalkulasi titik grafik SVG
  const chartPoints =
    activeHistory.length > 0
      ? activeHistory
          .map((val, idx) => {
            const x =
              activeHistory.length > 1
                ? (idx / (activeHistory.length - 1)) * 500
                : 250;
            const y = 100 - (val / 100) * 80;
            return `${x},${y}`;
          })
          .join(" ")
      : "0,100 500,100";

  const handleMarkWatered = () => {
    setWateredToast(true);
    if (isSimulating) setSimulatedValue(68);
    setTimeout(() => setWateredToast(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#0B111E] text-slate-100 p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* HEADER */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Leaf className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Smart Soil
              </h1>
              <p className="text-sm text-slate-400">
                Pot Monstera - Teras Depan ({DEVICE_ID})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right mr-1">
              <p className="text-[11px] text-slate-400">Terakhir update</p>
              <p className="text-sm font-semibold text-white">{lastUpdate}</p>
            </div>

            {/* INDIKATOR ESP32 ONLINE / OFFLINE */}
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#131C2E] border text-xs font-medium transition-colors ${
                isOnline
                  ? "border-emerald-500/30 text-emerald-400"
                  : "border-slate-800 text-slate-500"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline
                    ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"
                    : "bg-slate-600"
                }`}
              />
              {isSimulating
                ? "Mode Simulasi"
                : isOnline
                ? "ESP32 Online"
                : "ESP32 Offline"}
            </div>

            <button
              onClick={() => setIsSimulating(!isSimulating)}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#131C2E] border border-slate-800 text-xs font-medium text-slate-200 hover:border-slate-700 transition cursor-pointer"
            >
              <div
                className={`w-8 h-4 rounded-full p-0.5 transition-colors ${
                  isSimulating ? "bg-emerald-500" : "bg-slate-600"
                }`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white transition-transform ${
                    isSimulating ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
              Mode Simulasi
            </button>
          </div>
        </header>

        {/* GRID UTAMA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* KOLOM KIRI */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="bg-[#131C2E] border border-slate-800/80 rounded-2xl p-6 flex flex-col justify-between flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    PEMANTAUAN TANAH
                  </p>
                  <h2 className="text-lg font-semibold text-white mt-0.5">
                    Kelembapan Tanah
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                    !isOnline
                      ? "bg-slate-800/60 text-slate-400 border-slate-700"
                      : isDry
                      ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      !isOnline
                        ? "bg-slate-500"
                        : isDry
                        ? "bg-amber-400"
                        : "bg-emerald-400"
                    }`}
                  />
                  {!isOnline ? "Terputus" : isDry ? "Kering" : "Optimal"}
                </span>
              </div>

              <div className="relative w-56 h-56 mx-auto my-6 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="transparent"
                    stroke="#1E293B"
                    strokeWidth="14"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="transparent"
                    stroke={
                      !isOnline ? "#475569" : isDry ? "#F59E0B" : "#10B981"
                    }
                    strokeWidth="14"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <Leaf
                    className={`w-5 h-5 mb-1 ${
                      isOnline ? "text-emerald-400" : "text-slate-500"
                    }`}
                  />
                  <div className="text-5xl font-bold text-white tracking-tight">
                    {currentMoisture}
                    <span className="text-xl text-slate-400 font-normal ml-0.5">
                      %
                    </span>
                  </div>
                  <p
                    className={`text-sm font-semibold mt-1 ${
                      !isOnline
                        ? "text-slate-500"
                        : isDry
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {!isOnline ? "Offline" : isDry ? "Kering" : "Lembap"}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[#131C2E] border border-slate-800/80 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                  <Leaf className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    REKOMENDASI PERAWATAN
                  </p>
                  <p className="text-sm font-medium text-white mt-0.5">
                    {!isOnline
                      ? "Menunggu koneksi dari alat ESP32..."
                      : isDry
                      ? "Tanah mulai kering, segera siram manual."
                      : "Kelembapan tanah dalam kondisi ideal."}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {isDry
                      ? `Lebih rendah dari batas kering ${threshold}%`
                      : `Di atas batas minimal ${threshold}%`}
                  </p>
                </div>
              </div>

              <button
                onClick={handleMarkWatered}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                {wateredToast ? "Tercatat!" : "Catat Sudah Disiram"}
              </button>
            </div>
          </div>

          {/* KOLOM KANAN */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-[#131C2E] border border-slate-800/80 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white">
                  Statistik Hari Ini
                </h2>
                <span className="text-[11px] font-medium text-slate-400 tracking-wider uppercase">
                  {activeHistory.length} PEMBACAAN
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className="bg-[#0F1726] border border-slate-800/80 rounded-xl p-4 relative overflow-hidden">
                  <p className="text-xs text-slate-400">Minimum</p>
                  <p className="text-2xl font-bold text-white mt-2">
                    {minVal}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">
                      %
                    </span>
                  </p>
                  <span className="absolute bottom-3 right-3 w-4 h-1 rounded-full bg-amber-400" />
                </div>

                <div className="bg-[#0F1726] border border-slate-800/80 rounded-xl p-4 relative overflow-hidden">
                  <p className="text-xs text-slate-400">Rata-rata</p>
                  <p className="text-2xl font-bold text-white mt-2">
                    {avgVal}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">
                      %
                    </span>
                  </p>
                  <span className="absolute bottom-3 right-3 w-4 h-1 rounded-full bg-emerald-400" />
                </div>

                <div className="bg-[#0F1726] border border-slate-800/80 rounded-xl p-4 relative overflow-hidden">
                  <p className="text-xs text-slate-400">Maksimum</p>
                  <p className="text-2xl font-bold text-white mt-2">
                    {maxVal}
                    <span className="text-xs font-normal text-slate-400 ml-0.5">
                      %
                    </span>
                  </p>
                  <span className="absolute bottom-3 right-3 w-4 h-1 rounded-full bg-blue-500" />
                </div>
              </div>
            </div>

            <div className="bg-[#131C2E] border border-slate-800/80 rounded-2xl p-6 flex-1 flex flex-col justify-between">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    12 JAM TERAKHIR
                  </p>
                  <h2 className="text-base font-semibold text-white mt-0.5">
                    Grafik Riwayat
                  </h2>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Kelembapan
                </div>
              </div>

              <div className="w-full h-36 mt-2">
                <svg
                  viewBox="0 0 500 100"
                  preserveAspectRatio="none"
                  className="w-full h-full overflow-visible"
                >
                  <defs>
                    <linearGradient id="soilGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <polygon
                    fill="url(#soilGrad)"
                    points={`0,100 ${chartPoints} 500,100`}
                  />
                  <polyline
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.5"
                    points={chartPoints}
                  />
                </svg>
              </div>
            </div>

            <div className="bg-[#131C2E] border border-slate-800/80 rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-semibold text-white">Pengaturan</h2>

              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div>
                  <p className="text-sm font-medium text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-slate-400" />
                    Notifikasi Peringatan Kering
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Peringatan saat kelembapan rendah
                  </p>
                </div>

                <button
                  onClick={() => setNotifEnabled(!notifEnabled)}
                  className={`w-11 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                    notifEnabled ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      notifEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  Profil Tanaman
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">Batas Minimal</span>
                  <input
                    type="range"
                    min={15}
                    max={80}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="w-24 accent-amber-400 cursor-pointer"
                  />
                  <span className="text-sm font-bold text-amber-400 w-9 text-right">
                    {threshold}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}