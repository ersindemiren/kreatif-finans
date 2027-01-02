import { useEffect, useState, useCallback, useRef } from 'react';
import { fetchFinansData, AuthError } from './parseData.js';

const TAZE_MS = 60 * 1000;

export function useFinansData(asEmail, yil) {
  const [state, setState] = useState({ loading: true, error: null, data: null, unauthorized: false });
  // Yıl başına bellek önbelleği: daha önce açılan yıla dönüş anında olur, arka planda tazelenir
  const onbellek = useRef(new Map());

  const load = useCallback(async (zorla = false) => {
    const k = `${asEmail || ''}|${yil || ''}`;
    const hit = onbellek.current.get(k);
    if (hit && !zorla) {
      setState({ loading: false, error: null, data: hit.data, unauthorized: false });
      if (Date.now() - hit.at < TAZE_MS) return;
    } else {
      setState((s) => ({ ...s, loading: true, error: null }));
    }
    try {
      const data = await fetchFinansData(asEmail, yil);
      onbellek.current.set(k, { at: Date.now(), data });
      setState({ loading: false, error: null, data, unauthorized: false });
    } catch (err) {
      setState({ loading: false, error: err.message || String(err), data: null, unauthorized: err instanceof AuthError });
    }
  }, [asEmail, yil]);

  useEffect(() => {
    // Görüntülenen kullanıcı değişince eski verinin kısa süre bile görünmemesi için veri sıfırlanır
    onbellek.current = new Map();
    setState({ loading: true, error: null, data: null, unauthorized: false });
  }, [asEmail]);

  useEffect(() => { load(); }, [load]);

  return { ...state, reload: () => load(true) };
}
