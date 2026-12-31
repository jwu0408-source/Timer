import { useEffect, useState } from 'react';
import { useEditor } from '../../app/editorStore';
import { handleBack, useNav } from '../../app/nav';
import { previewSound, previewVoice, stopPreview } from '../../app/soundDirector';
import {
  DEFAULT_SOUND_NAME,
  SOUNDS,
  SOUND_CUE_NAMES,
  VOICES,
  changeSoundOption,
  isSoundChanged,
  roundSound,
  soundCueTypesFor,
  soundFor,
  soundName,
  type SoundId,
} from '../../domain/sound/sounds';
import type { SoundCueType, SoundOptions, VoiceId } from '../../domain/timer/types';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { Toggle } from '../components/Toggle';
import './TimerEditScreen.css';
import './SoundEditScreen.css';

const CUE_WHEN: Record<SoundCueType, string> = {
  PREPARE: '준비가 끝나기 전에',
  WORK: '운동 구간으로 넘어갈 때',
  REST: '휴식 구간으로 넘어갈 때',
  ROUND: '다음 라운드가 시작될 때',
  CYCLE: '사이클 하나가 끝날 때',
};

/** 기본 알림(음성)이 하는 말 (5.4) */
const DEFAULT_CUE_SPEECH: Record<Exclude<SoundCueType, 'ROUND'>, string> = {
  PREPARE: '3, 2, 1 시작',
  WORK: '3, 2, 1 시작',
  REST: '3, 2, 1 휴식',
  CYCLE: '사이클 종료',
};

/** 사운드 목록에 보이는 순서 (디자인 시안의 순서) */
const SOUND_ORDER: SoundId[] = ['whistle', 'bell', 'buzzer', 'beep'];
/** "라운드" 알림음 목록: 기본값인 벨이 첫 줄 */
const ROUND_SOUND_ORDER: SoundId[] = ['bell', 'beep', 'whistle', 'buzzer'];

/** SCR-SND-01 사운드 편집. 확인을 눌러야 편집 중인 타이머에 담긴다 */
export function SoundEditScreen() {
  const draft = useEditor((s) => s.draft);
  const [options, setOptions] = useState<SoundOptions>(() => ({ ...draft?.sound_options }));
  const [voice, setVoice] = useState<VoiceId>(() => draft?.voice ?? 'female');
  const [ticktock, setTicktock] = useState(() => draft?.ticktock ?? true);
  const [picking, setPicking] = useState<SoundCueType | null>(null);

  // 시트를 닫거나 화면을 나가면 들려주던 소리를 끈다.
  useEffect(() => {
    if (picking === null) stopPreview();
  }, [picking]);
  useEffect(() => stopPreview, []);

  if (!draft) return null;

  const confirm = () => {
    // SoundOptionChanged: 실제 저장은 타이머를 저장할 때 함께 된다.
    useEditor.getState().soundOptionChanged(options, voice, ticktock);
    useNav.getState().pop();
  };

  /** ChangeSoundOption: 한 번 들려주고 그 종류의 알림음을 바꾼다 */
  const choose = (cue: SoundCueType, sound: SoundId | null) => {
    previewSound(cue, sound, voice);
    setOptions((o) => changeSoundOption(o, cue, sound));
  };

  return (
    <div className="screen">
      <header className="topbar">
        <button type="button" className="topbar-back" aria-label="뒤로" onClick={handleBack}>
          <Icon name="back" />
        </button>
        <h1 className="topbar-title">알림음</h1>
      </header>

      <div className="snd-body">
        <div className="snd-voice">
          <span id="snd-voice-label">음성</span>
          <div className="snd-voice-seg" role="radiogroup" aria-labelledby="snd-voice-label">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={voice === v.id}
                className={voice === v.id ? 'is-selected' : undefined}
                onClick={() => {
                  // 누르면 "삼, 이, 일, 시작"을 그 목소리로 들려준다.
                  previewVoice(v.id);
                  setVoice(v.id);
                }}
              >
                {v.name}
              </button>
            ))}
          </div>
        </div>
        <div className="row snd-ticktock">
          <div className="row-text">
            <b>째깍 소리</b>
            <span>진행되는 동안 작게 틱톡. 마지막 3초에는 멈춰요</span>
          </div>
          <Toggle label="째깍 소리" on={ticktock} onChange={setTicktock} />
        </div>
        <p className="snd-intro">
          이 타이머에만 적용돼요. 바꾸지 않으면 기본 알림 “3, 2, 1”을 써요.
        </p>
        <div className="edit-stack">
          {soundCueTypesFor(draft.type).map((cue) => {
            const changed = isSoundChanged(options, cue);
            return (
              <button key={cue} type="button" className="row" onClick={() => setPicking(cue)}>
                <div className="row-text">
                  <b>{SOUND_CUE_NAMES[cue]}</b>
                  <span>{CUE_WHEN[cue]}</span>
                </div>
                <span className={`row-value${changed ? ' is-changed' : ''}`}>
                  {soundName(options, cue)}
                </span>
                <Icon name="chevron-right" />
              </button>
            );
          })}
        </div>
        <p className="snd-note">{draft.type === 'CUSTOM' ? '라운드 알림음 뒤에는 시작할 구간의 알림이 이어져요. ' : ''}
          세트 종료 알림과 운동 종료 알림은 기본 소리로 고정돼요.</p>
      </div>

      <footer className="snd-foot">
        <button type="button" className="btn is-primary" onClick={confirm}>
          확인
        </button>
      </footer>

      {picking && (
        <BottomSheet
          title={`${SOUND_CUE_NAMES[picking]} 알림음`}
          description="누르면 한 번 들려줘요"
          onClose={() => setPicking(null)}
        >
          <div className="snd-list">
            {/* "라운드"는 음성이 없어서 기본 알림 줄이 없다. 벨이 기본값이다 */}
            {picking !== 'ROUND' && (
              <SoundItem
                name={DEFAULT_SOUND_NAME}
                hint={`“${DEFAULT_CUE_SPEECH[picking]}”`}
                selected={soundFor(options, picking) === null}
                onClick={() => choose(picking, null)}
              />
            )}
            {(picking === 'ROUND' ? ROUND_SOUND_ORDER : SOUND_ORDER).map((id) => (
              <SoundItem
                key={id}
                name={SOUNDS.find((s) => s.id === id)?.name ?? id}
                hint={picking === 'ROUND' && id === 'bell' ? '기본' : undefined}
                selected={(picking === 'ROUND' ? roundSound(options) : soundFor(options, picking)) === id}
                onClick={() => choose(picking, id)}
              />
            ))}
          </div>
          <div className="snd-sheet-foot">
            <button type="button" className="btn is-primary" onClick={() => setPicking(null)}>
              확인
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

function SoundItem(props: { name: string; hint?: string; selected: boolean; onClick(): void }) {
  return (
    <button
      type="button"
      className={`snd-item${props.selected ? ' is-selected' : ''}`}
      aria-pressed={props.selected}
      onClick={props.onClick}
    >
      <Icon name="speaker" size={20} />
      <b>{props.name}</b>
      <span>{props.hint}</span>
      {props.selected && <Icon name="check" size={22} />}
    </button>
  );
}
