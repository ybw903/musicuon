import type { ISong, PlayMode, SongMetadata } from './types'

/**
 * 창 사이에 주고받는 이벤트의 이름과 데이터 타입.
 * 이름을 바꾸거나 이벤트를 추가할 때는 이 파일만 수정하면 보내는 코드와 받는 코드의 타입이 함께 검사된다.
 */
export interface AppEvents {
  /** 플레이어 창 → 목록 창: 이벤트를 받을 준비가 됐다. */
  player_ready: void
  /** 플레이어 창 → 목록 창: 다음 곡을 요청한다. */
  next_song_request: PlayMode
  /** 플레이어 창 → 목록 창: 이전 곡을 요청한다. */
  prev_song_request: PlayMode
  /** 플레이어 창 → 목록 창: 곡 재생이 끝났다. */
  song_ended: PlayMode
  /** 목록 창 → 플레이어 창: 이 곡을 재생한다. */
  play_song: { song: ISong }
  /** 목록 창 → 플레이어 창: 재생을 멈춘다. 목록이 비었으면 song은 null이다. */
  stop_playback: { song: ISong | null }
  /** 목록 창 → 플레이어 창: 재생 중인 곡의 태그가 바뀌었다. */
  current_song_updated: { song: ISong }
  /** Rust → 목록 창: 파일의 태그를 수정했다. src/metadata.rs의 write_metadata가 보낸다. */
  update_song_metadata: SongMetadata
}

export type EventName = keyof AppEvents

/** 데이터가 없는 이벤트는 이름만으로 보낸다. */
export type EventPayloadArgs<K extends EventName> = AppEvents[K] extends void
  ? []
  : [payload: AppEvents[K]]
