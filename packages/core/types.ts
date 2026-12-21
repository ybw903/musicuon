import type { IFormat } from 'music-metadata'

export interface ISong {
  id: string
  src: string
  path: string
  name: string
  title: string
  artist: string
  album: string
  year: number
  format: IFormat
}

/** Rust의 Song 구조체(src-tauri/src/metadata.rs)와 같은 형태다. */
export type SongMetadata = Omit<ISong, 'format'> & {
  /** 새 앨범 아트 파일 경로. 바꾸지 않으면 빈 문자열이다. */
  artwork_file_path: string
}

export interface PlayMode {
  repeat: boolean
  shuffle: boolean
}

export interface Artwork {
  /** Rust의 Vec<u8>은 JSON 숫자 배열로 전달된다. */
  data: number[]
  format: string
}

export interface LRCLIBLyric {
  id: number
  trackName: string
  artistName: string
  duration: number
  instrumental: boolean
  plainLyrics: string
  syncedLyrics: string
}

export interface SyncedLyric {
  timestamp: number
  lyric: string
}
