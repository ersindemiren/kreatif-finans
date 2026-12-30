// Kartın sağ üst köşesindeki küçük "i" simgesi: üzerine gelince (ya da dokununca) açıklama kutusu açılır.
import React, { useRef, useState } from 'react';

export const SURE_BILGI = {
  'Girilen Süre': "Everhour'da bir müşteriye (markaya) bağlanmış süredir.",
  'Atanmamış Süre': "Everhour'da bir müşteriye (markaya) bağlanmamış süredir.",
  'Gerçekleşen Süre': "Everhour'daki toplam süredir. Girilen Süre ile Atanmamış Süre'nin toplamına eşittir.",
};

export default function BilgiIpucu({ metin }) {
  const ref = useRef(null);
  const [yer, setYer] = useState(null);
  if (!metin) return null;
  const ac = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(240, window.innerWidth - 16);
    setYer({ left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), top: r.bottom + 6, w });
  };
  const kapat = () => setYer(null);
  return (
    <span className="absolute top-2 right-2">
      <button
        ref={ref}
        type="button"
        aria-label="Bilgi"
        onMouseEnter={ac}
        onMouseLeave={kapat}
        onFocus={ac}
        onBlur={kapat}
        onClick={(e) => { e.stopPropagation(); yer ? kapat() : ac(); }}
        className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 text-slate-400 dark:text-slate-500 hover:text-slate-700 hover:border-slate-500 text-[10px] font-semibold leading-none flex items-center justify-center cursor-help"
      >
        i
      </button>
      {yer && (
        <span role="tooltip" style={{ position: 'fixed', left: yer.left, top: yer.top, width: yer.w }} className="z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-3 text-xs leading-snug text-slate-700 dark:text-slate-200 pointer-events-none">
          {metin}
        </span>
      )}
    </span>
  );
}
