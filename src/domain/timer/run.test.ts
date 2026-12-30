import { describe, expect, it } from 'vitest';
import {
  applyElapsed,
  catchUp,
  createRun,
  getView,
  markHidden,
  pauseTimer,
  resetTimer,
  resumeFromHidden,
  resumeTimer,
  returnFromHidden,
  returnToIdle,
  skipInterval,
  startTimer,
  tick,
  type TimerEvent,
} from './run';
import { bikeAndBag, drive, iv, makeTimer } from './testing';

const T0 = 1_800_000_000_000; // 임의의 시작 시각
const sec = (s: number) => T0 + s * 1000;
const types = (events: TimerEvent[]) => events.map((e) => e.type);

describe('타이머 실행 (5.2, 5.3)', () => {
  it('대기 상태는 첫 단계(준비)의 처음 시간을 보여 준다', () => {
    const v = getView(createRun(bikeAndBag()), T0);
    expect(v.status).toBe('IDLE');
    expect(v.step.name).toBe('준비');
    expect(v.step_remaining_sec).toBe(10);
    expect(v.total_remaining_sec).toBe(130);
  });

  it('준비가 꺼져 있으면 시작하자마자 첫 구간이다', () => {
    const { run, events } = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0);
    expect(types(events)).toEqual(['TimerStarted']);
    const v = getView(run, T0);
    expect([v.status, v.step.name, v.step_remaining_sec]).toEqual(['INTERVAL', '바이크', 60]);
  });

  it('AC-01: 세 구간이 순서대로 진행되고 바뀔 때마다 알림 이벤트가 난다', () => {
    const started = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    const { run, events } = drive(started, T0, sec(121));

    const flow = events
      .filter((e) => e.type !== 'IntervalEnding')
      .map((e) => (e.type === 'IntervalCompleted' ? [e.step.name, e.next.name, e.step.end_cues] : e.type));
    expect(flow).toEqual([
      ['바이크', '휴식', ['REST']],
      ['휴식', '샌드백', ['WORK']],
      'TimerFinished',
    ]);
    // 구간마다 끝나기 3, 2, 1초 전에 알린다
    const endings = events.filter((e) => e.type === 'IntervalEnding');
    expect(endings.map((e) => `${e.step.name}${e.seconds_left}`)).toEqual([
      '바이크3', '바이크2', '바이크1',
      '휴식3', '휴식2', '휴식1',
      '샌드백3', '샌드백2', '샌드백1',
    ]);
    expect(getView(run, sec(121)).status).toBe('FINISHED');
  });

  it('구간 전환 시점이 실제 경과 시간과 맞는다', () => {
    let run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    expect(tick(run, sec(56.9)).events).toEqual([]);
    const a = tick(run, sec(57));
    expect(a.events).toMatchObject([{ type: 'IntervalEnding', seconds_left: 3 }]);
    run = a.run;
    expect(tick(run, sec(57.5)).events).toEqual([]); // 같은 이벤트를 다시 내지 않는다
    run = drive(run, sec(58), sec(59.9)).run;
    expect(getView(run, sec(59.9)).step.name).toBe('바이크');
    const b = tick(run, sec(60));
    expect(types(b.events)).toEqual(['IntervalCompleted']);
    const v = getView(b.run, sec(60));
    expect([v.step.name, v.step_remaining_sec]).toEqual(['휴식', 30]);
  });

  it('남은 초는 올림으로 보인다: 60에서 시작해 1까지 보이고 0이 되는 순간 넘어간다', () => {
    const run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    expect(getView(run, sec(0)).step_remaining_sec).toBe(60);
    expect(getView(run, sec(0.001)).step_remaining_sec).toBe(60);
    expect(getView(run, sec(1)).step_remaining_sec).toBe(59);
    expect(getView(run, sec(59.999)).step_remaining_sec).toBe(1);
    expect(getView(run, sec(60)).step.name).toBe('휴식');
  });

  it('AC-02: 8라운드 3세트를 끝까지 진행하면 종료는 한 번이고 쿨다운은 두 번이다', () => {
    const timer = makeTimer({ set_count: 3, cooldown_enabled: true }, 'TABATA');
    const started = startTimer(createRun(timer), T0).run;
    const { run, events } = drive(started, T0, sec(791), 250);
    const completed = events.filter((e) => e.type === 'IntervalCompleted');
    expect(completed.filter((e) => e.next.kind === 'COOLDOWN')).toHaveLength(2);
    expect(completed.filter((e) => e.step.end_cues.includes('SET_END'))).toHaveLength(2);
    expect(completed.filter((e) => e.step.end_cues.includes('ROUND'))).toHaveLength(21);
    expect(events.filter((e) => e.type === 'TimerFinished')).toHaveLength(1);
    expect(types(events).at(-1)).toBe('TimerFinished');
    expect(run.phase).toBe('FINISHED');
  });

  it('AC-03: 일시정지하고 10초 뒤 재개하면 멈춘 시점의 남은 시간에서 이어진다', () => {
    let run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    const paused = pauseTimer(run, sec(20));
    expect(types(paused.events)).toEqual(['TimerPaused']);
    run = paused.run;
    for (const at of [sec(20), sec(25), sec(30)]) {
      const v = getView(run, at);
      expect([v.status, v.step.name, v.step_remaining_sec]).toEqual(['PAUSED', '바이크', 40]);
      expect(v.total_remaining_sec).toBe(100);
    }
    const resumed = resumeTimer(run, sec(30));
    expect(types(resumed.events)).toEqual(['TimerResumed']);
    run = resumed.run;
    expect(getView(run, sec(30)).step_remaining_sec).toBe(40);
    expect(getView(run, sec(35)).step_remaining_sec).toBe(35);
    // 전환도 멈춘 만큼 늦게 일어난다
    expect(types(drive(run, sec(30), sec(69.9)).events)).not.toContain('IntervalCompleted');
    expect(types(drive(run, sec(30), sec(70)).events)).toContain('IntervalCompleted');
  });

  it('AC-10: 전체 남은 시간은 일시정지 중 멈추고 건너뛴 만큼 줄어든다', () => {
    let run = createRun(makeTimer({ round_count: 2 }, 'ROUND'));
    expect(getView(run, T0).total_ms).toBe(190_000);
    run = startTimer(run, T0).run;
    expect(getView(run, sec(5)).total_remaining_sec).toBe(185);

    run = pauseTimer(run, sec(5)).run;
    expect(getView(run, sec(15)).total_remaining_sec).toBe(185);
    run = resumeTimer(run, sec(15)).run;
    expect(getView(run, sec(16)).total_remaining_sec).toBe(184);

    // 준비가 4초 남았을 때 건너뛰면 전체 남은 시간이 4초 줄고 다음 구간은 처음부터 시작한다
    run = skipInterval(run, sec(16)).run;
    const v = getView(run, sec(16));
    expect([v.status, v.step.name, v.step_remaining_sec]).toEqual(['INTERVAL', '운동', 60]);
    expect(v.total_remaining_sec).toBe(180);
    expect(getView(run, sec(17)).step_remaining_sec).toBe(59);
  });

  it('건너뛴 뒤에는 다음 구간의 알림만 난다', () => {
    let run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    run = drive(run, T0, sec(58)).run; // 바이크 3, 2까지 울림
    const skipped = skipInterval(run, sec(58));
    expect(skipped.events).toEqual([]);
    const { events } = drive(skipped.run, sec(58), sec(88));
    expect(events.map((e) => (e.type === 'IntervalEnding' ? `${e.step.name}${e.seconds_left}` : e.type)))
      .toEqual(['휴식3', '휴식2', '휴식1', 'IntervalCompleted']);
  });

  it('마지막 단계에서 건너뛰면 종료로 간다', () => {
    let run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    run = skipInterval(run, sec(1)).run;
    run = skipInterval(run, sec(2)).run;
    expect(getView(run, sec(2)).next_step).toBeNull();
    const r = skipInterval(run, sec(3));
    expect(types(r.events)).toEqual(['TimerFinished']);
    expect(getView(r.run, sec(3)).status).toBe('FINISHED');
    expect(getView(r.run, sec(3)).total_remaining_sec).toBe(0);
  });

  it('건너뛰기는 진행 중에만 된다', () => {
    const idle = createRun(bikeAndBag());
    expect(skipInterval(idle, T0).run).toBe(idle);
    const paused = pauseTimer(startTimer(idle, T0).run, sec(1)).run;
    expect(skipInterval(paused, sec(2)).run).toBe(paused);
  });

  it('초기화는 진행 중이든 일시정지 중이든 첫 단계의 처음 시간으로 되돌린다', () => {
    const running = drive(startTimer(createRun(bikeAndBag()), T0).run, T0, sec(40)).run;
    const paused = pauseTimer(running, sec(40)).run;
    for (const run of [running, paused]) {
      const r = resetTimer(run);
      expect(types(r.events)).toEqual(['TimerReset']);
      const v = getView(r.run, sec(50));
      expect([v.status, v.step.name, v.step_remaining_sec]).toEqual(['IDLE', '준비', 10]);
      expect(v.total_remaining_sec).toBe(130);
    }
  });

  it('종료 뒤에는 같은 타이머의 대기 상태로 돌아가 다시 시작할 수 있다', () => {
    const done = drive(startTimer(createRun(bikeAndBag()), T0).run, T0, sec(131)).run;
    expect(done.phase).toBe('FINISHED');
    const idle = returnToIdle(done);
    expect(getView(idle, sec(140)).status).toBe('IDLE');
    expect(getView(idle, sec(140)).step_remaining_sec).toBe(10);
    expect(startTimer(idle, sec(140)).run.phase).toBe('RUNNING');
  });

  it('3초보다 짧은 단계는 남은 초만큼만 센다', () => {
    const timer = makeTimer({
      prepare_enabled: false,
      intervals: [iv('긴 운동', 'WORK', 10), iv('짧은 휴식', 'REST', 2), iv('운동', 'WORK', 5)],
    });
    const { events } = drive(startTimer(createRun(timer), T0).run, T0, sec(12));
    const rest = events.filter((e) => e.type === 'IntervalEnding' && e.step.name === '짧은 휴식');
    expect(rest.map((e) => e.type === 'IntervalEnding' && e.seconds_left)).toEqual([2, 1]);
  });

  it('상태는 단계 종류를 따른다: 준비, 구간, 쿨다운', () => {
    const timer = makeTimer({ set_count: 2, cooldown_enabled: true }, 'ROUND');
    const run = startTimer(createRun(timer), T0).run;
    expect(getView(run, sec(5)).status).toBe('PREPARE');
    expect(getView(run, sec(15)).status).toBe('INTERVAL');
    const v = getView(run, sec(105));
    expect([v.status, v.step.name, v.step_remaining_sec]).toEqual(['COOLDOWN', '쿨다운', 25]);
    expect(v.next_step?.name).toBe('운동');
  });

  it('Android: 화면이 다시 보이면 위치를 다시 맞추고 지나간 알림은 울리지 않는다', () => {
    const run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    // 60초 뒤가 아니라 75초 뒤에 처음 돌아왔다
    const r = catchUp(run, sec(75));
    expect(r.events).toEqual([]);
    const v = getView(r.run, sec(75));
    expect([v.step.name, v.step_remaining_sec]).toEqual(['휴식', 15]);
    const after = drive(r.run, sec(75), sec(90));
    expect(after.events.map((e) => (e.type === 'IntervalEnding' ? e.seconds_left : e.type)))
      .toEqual([3, 2, 1, 'IntervalCompleted']);
  });

  it('Android: 돌아왔을 때 전체 시간이 이미 지났으면 종료로 처리한다', () => {
    const run = startTimer(createRun(bikeAndBag()), T0).run;
    const r = catchUp(run, sec(600));
    expect(types(r.events)).toEqual(['TimerFinished']);
    expect(r.run.phase).toBe('FINISHED');
  });
});

describe('iPhone 웹앱: 돌아옴 선택 (5.5, SCR-TMR-07)', () => {
  // 바이크가 40초 남았을 때 화면이 가려진다
  const hiddenRun = () => {
    const run = startTimer(createRun(bikeAndBag({ prepare_enabled: false })), T0).run;
    return markHidden(run, sec(20));
  };

  it('10초 뒤 돌아오면 팝업을 띄우고, 고르기 전에는 가려진 시점에 멈춰 있다', () => {
    const run = hiddenRun();
    const back = returnFromHidden(run, sec(30));
    expect(back.prompt).toBe(true);
    expect(back.away_ms).toBe(10_000);
    for (const at of [sec(30), sec(45)]) {
      const v = getView(back.run, at);
      expect(v.awaiting_hidden_choice).toBe(true);
      expect([v.step.name, v.step_remaining_sec, v.total_remaining_sec]).toEqual(['바이크', 40, 100]);
      expect(tick(back.run, at).events).toEqual([]);
    }
  });

  it('멈춘 곳부터 이어 하기: 가려진 시점의 남은 시간에서 바로 이어서 센다', () => {
    const r = resumeFromHidden(hiddenRun(), sec(30));
    expect(types(r.events)).toEqual(['TimerResumed']);
    expect(getView(r.run, sec(30)).awaiting_hidden_choice).toBe(false);
    expect(getView(r.run, sec(30)).step_remaining_sec).toBe(40);
    expect(getView(r.run, sec(31)).step_remaining_sec).toBe(39);
    expect(getView(r.run, sec(31)).total_remaining_sec).toBe(99);
  });

  it('지난 시간 반영하기: 누른 순간까지의 실제 경과 시간으로 다시 계산한다', () => {
    // 10초 뒤 돌아와서 2초 더 있다가 눌렀다
    const r = applyElapsed(hiddenRun(), sec(32));
    expect(types(r.events)).toEqual(['TimerResumed']);
    expect(getView(r.run, sec(32)).step_remaining_sec).toBe(28);
    expect(getView(r.run, sec(33)).step_remaining_sec).toBe(27);
  });

  it('지난 시간 반영하기: 구간이 넘어갔으면 그 구간으로 가고 지나간 알림은 울리지 않는다', () => {
    const r = applyElapsed(hiddenRun(), sec(70));
    const v = getView(r.run, sec(70));
    expect([v.step.name, v.step_remaining_sec]).toEqual(['휴식', 20]);
    expect(tick(r.run, sec(70)).events).toEqual([]);
  });

  it('지난 시간 반영하기: 그사이 운동이 끝났으면 종료로 처리한다', () => {
    const r = applyElapsed(hiddenRun(), sec(500));
    expect(types(r.events)).toEqual(['TimerFinished']);
    expect(getView(r.run, sec(500)).status).toBe('FINISHED');
  });

  it('가려진 시간이 3초보다 짧으면 묻지 않고 지난 시간을 반영한다', () => {
    const back = returnFromHidden(hiddenRun(), sec(22));
    expect(back.prompt).toBe(false);
    expect(getView(back.run, sec(22)).awaiting_hidden_choice).toBe(false);
    expect(getView(back.run, sec(22)).step_remaining_sec).toBe(38);
  });

  it('대기와 일시정지에서는 뜨지 않는다', () => {
    const idle = createRun(bikeAndBag());
    expect(markHidden(idle, T0).hidden).toBeNull();
    expect(returnFromHidden(idle, sec(60)).prompt).toBe(false);

    const paused = pauseTimer(startTimer(idle, T0).run, sec(5)).run;
    const hidden = markHidden(paused, sec(6));
    expect(hidden.hidden).toBeNull();
    const back = returnFromHidden(hidden, sec(60));
    expect(back.prompt).toBe(false);
    expect(getView(back.run, sec(60)).step_remaining_sec).toBe(5);
  });
});
