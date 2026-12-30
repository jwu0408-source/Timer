import { useEffect, useRef, useState } from 'react';
import Dexie from 'dexie';

// M0 전용 확인 화면. M2에서 실제 화면으로 바뀐다.
// iPhone 홈 화면 웹앱에서 소리, 화면 켜짐 유지, 저장 유지를 확인한다.

const db = new Dexie('m0-check');
db.version(1).stores({ visits: '++id, at' });

export function App() {
  const audioRef = useRef<AudioContext | null>(null);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [wakeOn, setWakeOn] = useState(false);
  const add = (s: string) => setLog((l) => [...l, s]);

  useEffect(() => {
    (async () => {
      const standalone =
        (navigator as unknown as { standalone?: boolean }).standalone === true ||
        matchMedia('(display-mode: standalone)').matches;
      add(`홈 화면 앱으로 실행: ${standalone ? '예' : '아니오'}`);
      add(`Wake Lock 지원: ${'wakeLock' in navigator ? '예' : '아니오'}`);
      add(`진동 지원: ${'vibrate' in navigator ? '예' : '아니오'}`);
      if (navigator.storage?.persisted) {
        let p = await navigator.storage.persisted();
        if (!p && navigator.storage.persist) p = await navigator.storage.persist();
        add(`영구 저장 허용: ${p ? '예' : '아니오'}`);
      } else add('영구 저장 API 없음');
      await db.table('visits').add({ at: new Date().toISOString() });
      const n = await db.table('visits').count();
      add(`저장된 방문 기록 ${n}개 (앱을 닫았다 다시 열면 늘어나야 함)`);
    })().catch((e) => add(`오류: ${String(e)}`));
  }, []);

  // 화면으로 돌아올 때마다 Wake Lock을 다시 요청한다.
  useEffect(() => {
    const onVis = async () => {
      if (wakeOn && document.visibilityState === 'visible') {
        wakeRef.current = await navigator.wakeLock.request('screen').catch(() => null);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [wakeOn]);

  const beep = async () => {
    // 버튼을 누르는 순간 오디오 컨텍스트를 연다.
    const ctx = (audioRef.current ??= new AudioContext());
    await ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
    add(`소리 재생 시도 (상태: ${ctx.state})`);
  };

  const toggleWake = async () => {
    if (wakeOn) {
      await wakeRef.current?.release();
      wakeRef.current = null;
      setWakeOn(false);
      add('화면 켜짐 유지 해제');
      return;
    }
    try {
      wakeRef.current = await navigator.wakeLock.request('screen');
      setWakeOn(true);
      add('화면 켜짐 유지 요청 성공');
    } catch (e) {
      add(`화면 켜짐 유지 실패: ${String(e)}`);
    }
  };

  const btn = {
    padding: '18px',
    fontSize: 18,
    fontWeight: 700,
    border: 0,
    borderRadius: 14,
    background: '#C8F53C',
    color: '#0D0E10',
  } as const;

  return (
    <main
      style={{
        minHeight: '100dvh',
        padding: 'max(env(safe-area-inset-top), 16px) 16px max(env(safe-area-inset-bottom), 16px)',
        background: '#0D0E10',
        color: '#F5F6F7',
        fontFamily: 'system-ui, sans-serif',
        display: 'grid',
        gap: 12,
        alignContent: 'start',
      }}
    >
      <h1>M0 확인 화면</h1>
      <button style={btn} onClick={beep}>소리 내기</button>
      <button style={btn} onClick={toggleWake}>
        화면 켜짐 유지 {wakeOn ? '끄기' : '켜기'}
      </button>
      <ul style={{ paddingLeft: 18, lineHeight: 1.6 }}>
        {log.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </main>
  );
}
