import { useEffect, type ReactNode } from 'react';
import { handleBack, useNav, type Route } from './app/nav';
import { platform } from './app/services';
import { useTimers } from './app/timersStore';
import { SoundEditScreen } from './ui/screens/SoundEditScreen';
import { TimerEditScreen } from './ui/screens/TimerEditScreen';
import { StopwatchScreen } from './ui/screens/StopwatchScreen';
import { TimerListScreen } from './ui/screens/TimerListScreen';
import { TimerScreen } from './ui/screens/TimerScreen';
// 가로 화면 배치. 화면별 스타일 뒤에 온다.
import './ui/theme/landscape.css';

function renderScreen(route: Route): ReactNode {
  switch (route.name) {
    case 'list':
      return <TimerListScreen />;
    case 'edit':
      return <TimerEditScreen />;
    case 'sound':
      return <SoundEditScreen />;
    case 'timer':
      return <TimerScreen timerId={route.timerId} />;
    case 'stopwatch':
      return <StopwatchScreen />;
  }
}

export function App() {
  const ready = useTimers((s) => s.ready);
  const stack = useNav((s) => s.stack);

  useEffect(() => {
    void useTimers.getState().load();
    void platform.requestPersistentStorage();
    return platform.onBackKey(handleBack);
  }, []);

  return (
    <div className="app">
      {ready &&
        stack.map((route, i) => {
          // 아래에 깔린 화면은 그대로 두고 가려만 둔다. 돌아왔을 때 스크롤 위치와 펼침 상태가 남는다.
          const top = i === stack.length - 1;
          return (
            <div
              key={`${i}-${route.name}`}
              inert={!top}
              style={top ? undefined : { visibility: 'hidden' }}
            >
              {renderScreen(route)}
            </div>
          );
        })}
    </div>
  );
}
