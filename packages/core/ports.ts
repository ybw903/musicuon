/** 창 사이에 이벤트를 주고받는다. 앱에서는 Tauri 이벤트로 구현한다. */
export interface EventBus {
  listen<T>(name: string, handler: (payload: T) => void): Promise<() => void>
  emit<T>(name: string, payload?: T): Promise<void>
}

/** 플레이어 창을 연다. 이미 열려 있으면 아무것도 하지 않는다. */
export interface PlayerWindow {
  open(): Promise<void>
}

/** 로컬 파일 경로를 오디오 엘리먼트가 읽을 수 있는 주소로 바꾼다. */
export type ToFileSrc = (path: string) => string
