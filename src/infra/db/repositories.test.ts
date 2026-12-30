import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { profileTitle } from '../../domain/profile/profile';
import { totalDurationSec } from '../../domain/timer/sequence';
import { bikeAndBag, iv, makeTimer } from '../../domain/timer/testing';
import { TimerValidationError } from '../../domain/timer/validate';
import { AppDb } from './db';
import { DexieProfileRepository } from './profileRepository';
import { DexieTimerRepository } from './timerRepository';

let seq = 0;
const opened: AppDb[] = [];
function openDb(name = `test-${++seq}`) {
  const db = new AppDb(name);
  opened.push(db);
  return db;
}

afterEach(async () => {
  for (const db of opened.splice(0)) db.close();
});

describe('타이머 저장소 (FR-10, FR-11)', () => {
  it('AC-04: 저장한 뒤 앱을 다시 열어도 같은 설정으로 목록에 보인다', async () => {
    const db = openDb('reopen');
    const timer = bikeAndBag({
      round_count: 3,
      set_count: 2,
      cooldown_enabled: true,
      sound_options: { REST: 'bell' },
    });
    await new DexieTimerRepository(db).save(timer);
    db.close();

    const list = await new DexieTimerRepository(openDb('reopen')).list();
    expect(list).toHaveLength(1);
    const { updated_at: _u, ...saved } = list[0];
    const { updated_at: _v, ...original } = timer;
    expect(saved).toEqual(original);
    expect(totalDurationSec(list[0])).toBe(totalDurationSec(timer));
  });

  it('구간의 순서와 내용이 그대로 저장된다', async () => {
    const repo = new DexieTimerRepository(openDb());
    const timer = bikeAndBag();
    await repo.save(timer);
    const got = await repo.get(timer.id);
    expect(got!.intervals.map((i) => [i.name, i.type, i.duration_sec])).toEqual([
      ['바이크', 'WORK', 60],
      ['휴식', 'REST', 30],
      ['샌드백', 'WORK', 30],
    ]);
  });

  it('이름이 같은 타이머를 여러 개 저장할 수 있다', async () => {
    const repo = new DexieTimerRepository(openDb());
    await repo.save(makeTimer({ name: '스파링' }));
    await repo.save(makeTimer({ name: '스파링' }));
    expect(await repo.list()).toHaveLength(2);
  });

  it('잘못된 값은 저장되지 않고 기존 값도 바뀌지 않는다', async () => {
    const repo = new DexieTimerRepository(openDb());
    const timer = bikeAndBag();
    await repo.save(timer);
    const broken = { ...timer, name: '바뀐 이름', intervals: [iv('운동', 'WORK', 0)] };
    await expect(repo.save(broken)).rejects.toBeInstanceOf(TimerValidationError);
    const got = await repo.get(timer.id);
    expect(got!.name).toBe('바이크와 샌드백');
    expect(got!.intervals).toHaveLength(3);

    await expect(repo.save(makeTimer({ name: '' }))).rejects.toBeInstanceOf(TimerValidationError);
    expect(await repo.list()).toHaveLength(1);
  });

  it('만든 뒤에는 종류를 바꿀 수 없다', async () => {
    const repo = new DexieTimerRepository(openDb());
    const timer = makeTimer({}, 'ROUND');
    await repo.save(timer);
    await expect(repo.save({ ...timer, type: 'CUSTOM' })).rejects.toThrow('종류');
    expect((await repo.get(timer.id))!.type).toBe('ROUND');
  });

  it('고쳐서 저장하면 만든 시각과 마지막 사용 시각은 남는다', async () => {
    const repo = new DexieTimerRepository(openDb());
    const timer = makeTimer({ name: '처음' });
    await repo.save(timer);
    await repo.markUsed(timer.id, new Date('2026-12-31T09:00:00Z'));
    await repo.save({ ...timer, name: '고침', created_at: '2000-01-01T00:00:00.000Z' });
    const got = (await repo.get(timer.id))!;
    expect(got.name).toBe('고침');
    expect(got.created_at).toBe(timer.created_at);
    expect(got.last_used_at).toBe('2026-12-31T09:00:00.000Z');
  });

  it('목록은 최근에 쓴 순서다', async () => {
    const repo = new DexieTimerRepository(openDb());
    const a = makeTimer({ name: 'a', created_at: '2026-12-01T00:00:00.000Z' });
    const b = makeTimer({ name: 'b', created_at: '2026-12-02T00:00:00.000Z' });
    const c = makeTimer({ name: 'c', created_at: '2026-12-03T00:00:00.000Z' });
    for (const t of [a, b, c]) await repo.save(t);
    expect((await repo.list()).map((t) => t.name)).toEqual(['c', 'b', 'a']);
    await repo.markUsed(a.id, new Date('2026-12-31T00:00:00Z'));
    expect((await repo.list()).map((t) => t.name)).toEqual(['a', 'c', 'b']);
  });

  it('삭제하면 목록에서 사라지고 알림음 설정도 함께 지워진다', async () => {
    const db = openDb();
    const repo = new DexieTimerRepository(db);
    const keep = makeTimer({ name: '남김' });
    const gone = makeTimer({ name: '지움', sound_options: { WORK: 'buzzer' } });
    await repo.save(keep);
    await repo.save(gone);
    await repo.delete(gone.id);
    expect((await repo.list()).map((t) => t.name)).toEqual(['남김']);
    expect(await repo.get(gone.id)).toBeUndefined();
    expect(await db.timers.count()).toBe(1);
  });

  it('목소리를 고르기 전에 저장한 타이머는 그대로 두고 여성으로 읽는다', async () => {
    const db = openDb();
    const repo = new DexieTimerRepository(db);
    // 예전 버전이 저장한 모양: voice 값이 없다.
    const { voice: _voice, ticktock: _ticktock, ...old } = makeTimer({ id: 'old', name: '예전 타이머' }, 'TABATA');
    await db.timers.put(old as never);

    expect((await repo.get('old'))?.voice).toBe('female');
    expect((await repo.list())[0].voice).toBe('female');
    // 째깍 소리도 값이 없으면 켜짐이다.
    expect((await repo.get('old'))?.ticktock).toBe(true);
    expect('ticktock' in ((await db.timers.get('old')) as object)).toBe(false);
    // 저장된 내용은 고치지 않았다.
    expect('voice' in ((await db.timers.get('old')) as object)).toBe(false);
  });

  it('고른 목소리는 타이머마다 저장된다', async () => {
    const repo = new DexieTimerRepository(openDb());
    await repo.save(makeTimer({ id: 'm', voice: 'male' }, 'TABATA'));
    await repo.save(makeTimer({ id: 'f' }, 'ROUND'));
    expect((await repo.get('m'))?.voice).toBe('male');
    expect((await repo.get('f'))?.voice).toBe('female');
    // 째깍 소리를 끈 것도 타이머마다 저장된다.
    await repo.save(makeTimer({ id: 'quiet', ticktock: false }, 'ROUND'));
    expect((await repo.get('quiet'))?.ticktock).toBe(false);
    expect((await repo.get('f'))?.ticktock).toBe(true);
    // 모르는 값은 여성으로 저장한다.
    await repo.save(makeTimer({ id: 'x', voice: 'robot' as never }, 'ROUND'));
    expect((await repo.get('x'))?.voice).toBe('female');
  });

  it('저장된 사운드 id가 앱에서 빠졌으면 기본 알림으로 돌아간다', async () => {
    const db = openDb();
    const timer = makeTimer({ sound_options: { REST: 'bell' } });
    // 옛 버전이 저장해 둔 값을 흉내 낸다
    await db.timers.put({ ...timer, sound_options: { REST: 'bell', WORK: 'gong' } });
    const got = await new DexieTimerRepository(db).get(timer.id);
    expect(got!.sound_options).toEqual({ REST: 'bell' });
  });
});

describe('프로필 저장소 (FR-25)', () => {
  it('처음에는 이름이 비어 있는 프로필 한 줄만 있다', async () => {
    const db = openDb();
    const repo = new DexieProfileRepository(db);
    expect(await repo.get()).toMatchObject({ id: 1, name: '', name_prompted: false });
    await repo.get();
    expect(await db.profile.count()).toBe(1);
  });

  it('이름을 "영찬"으로 저장하고 다시 열면 제목이 "영찬의 타이머"다', async () => {
    const db = openDb('profile-reopen');
    await new DexieProfileRepository(db).setName('영찬');
    db.close();
    const profile = await new DexieProfileRepository(openDb('profile-reopen')).get();
    expect(profile).toMatchObject({ name: '영찬', name_prompted: true });
    expect(profileTitle(profile)).toBe('영찬의 타이머');
  });

  it('건너뛰면 이름을 비워 두고 다시 묻지 않는다', async () => {
    const repo = new DexieProfileRepository(openDb());
    expect(await repo.markPrompted()).toMatchObject({ name: '', name_prompted: true });
    expect(profileTitle(await repo.get())).toBe('나의 타이머');
  });

  it('10자를 넘는 이름은 저장되지 않는다', async () => {
    const repo = new DexieProfileRepository(openDb());
    await repo.setName('민수');
    await expect(repo.setName('가'.repeat(11))).rejects.toThrow('10자');
    expect((await repo.get()).name).toBe('민수');
  });
});
