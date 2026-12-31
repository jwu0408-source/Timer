# 소리의 출처와 라이선스

앱에 들어가는 소리는 배포해도 되는 것만 쓴다 (CLAUDE.md 5.4).

## 효과음: 직접 만든 소리

틱, 비프, 벨, 휘슬, 부저, 축하 소리, 준비 시작의 "삐이-", 째깍 소리는 음원 파일이 아니다. 앱이 실행될 때 `src/infra/audio/synth.ts`의
계산식으로 직접 만든다. 다른 사람의 녹음이나 샘플을 쓰지 않았으므로 따로 받아야 할 라이선스가 없다.

| 소리 | 쓰임 |
|---|---|
| tick | 효과음을 고른 알림이 3초 전부터 세는 소리 |
| start_beep | 준비 시간이 시작될 때의 길고 강한 "삐이-" |
| clock_tick, clock_tock | 준비, 휴식, 쿨다운 동안의 째깍 소리 (틱, 톡) |
| clock_sharp | 운동 구간의 급박한 째깍 소리 |
| beep, bell, whistle, buzzer | 사운드 목록의 효과음 4개 |
| finish | 운동 종료(축하) 알림 |

## 음성 (삼, 이, 일, 시작, 휴식, 준비, 세트 종료, 라운드 종료, 사이클 종료)
- AI 합성 음성입니다. 사람의 녹음이 아닙니다.
- 모델: Supertonic 3 (Copyright (c) 2026 Supertone Inc.), https://github.com/supertone-inc/supertonic
- 모델 라이선스: BigScience OpenRAIL-M. 6조에 따라 만든 음성(Output)에 대해 라이선서는 권리를 주장하지 않습니다.
- 만든 날: 2026-12-30. 만든 도구: sherpa-onnx (Apache-2.0), 모델 파일 sherpa-onnx-supertonic-3-tts-int8-2026-05-11
- 여성 음성과 남성 음성 두 가지가 있습니다. 둘 다 위와 같은 방법으로 만들었습니다.

파일은 목소리마다 `public/sounds/voice/female`과 `public/sounds/voice/male` 아래에 둔다.
앞뒤 무음과 소리 크기는 파일에서 이미 맞춰져 있어 앱은 그대로 재생한다.
2026-12-30에 18개 모두 최대값이 0.9가 되도록 크기를 맞췄고, 여성 set-end.wav와 prepare.wav는 앞의 무음을 0.01초로 잘랐다.

| 파일 이름 | 말 |
|---|---|
| 3.wav, 2.wav, 1.wav | "삼", "이", "일" |
| start.wav | "시작" |
| rest.wav | "휴식" |
| prepare.wav | "준비" |
| set-end.wav | "세트 종료" |
| round-end.wav | "라운드 종료". 2026-12-31부터 앱에서 쓰지 않는다 |
| cycle-end.wav | "사이클 종료" |
