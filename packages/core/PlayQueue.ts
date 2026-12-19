import type { ISong, PlayMode } from './types'

/**
 * 곡 목록과 현재 곡을 함께 관리한다. 재생 목록 창에서만 생성한다.
 * 현재 곡은 id로 구분하므로 목록의 순서가 바뀌거나 다른 곡을 삭제해도 유지된다.
 */
class PlayQueue {
  #songs: ISong[] = []
  #currentId: string | null = null

  get songs() {
    return this.#songs
  }

  get current(): ISong | null {
    return this.#songs[this.#currentIndex] ?? null
  }

  get #currentIndex() {
    return this.#songs.findIndex((song) => song.id === this.#currentId)
  }

  load(songs: ISong[]) {
    this.#songs = songs
  }

  add(song: ISong) {
    this.#songs.push(song)
  }

  /** 현재 곡을 삭제하면 이전 곡을, 첫 곡이었다면 새로운 첫 곡을 현재 곡으로 선택한다. */
  remove(idx: number): { currentRemoved: boolean } {
    const currentRemoved = idx === this.#currentIndex
    this.#songs.splice(idx, 1)

    if (currentRemoved) {
      this.#currentId = this.#songs[Math.max(idx - 1, 0)]?.id ?? null
    }

    return { currentRemoved }
  }

  swap(idxA: number, idxB: number) {
    const tmp = this.#songs[idxA]
    this.#songs[idxA] = this.#songs[idxB]
    this.#songs[idxB] = tmp
  }

  update(song: ISong) {
    const idx = this.#songs.findIndex(({ id }) => id === song.id)
    if (idx === -1) return
    this.#songs[idx] = song
  }

  select(idx: number): ISong {
    const song = this.#songs[idx]
    if (!song) throw new Error('invalid playlist position')

    this.#currentId = song.id
    return song
  }

  /** 마지막 곡에서는 반복 재생일 때 첫 곡으로 이동하고, 아니면 현재 곡을 유지한다. */
  next({ repeat, shuffle }: PlayMode): ISong | null {
    if (this.#songs.length === 0) return null
    if (shuffle) return this.select(this.#randomIndex())

    const lastIdx = this.#songs.length - 1
    if (this.#currentIndex === lastIdx) return this.select(repeat ? 0 : lastIdx)
    return this.select(this.#currentIndex + 1)
  }

  /** 첫 곡에서는 반복 재생일 때 마지막 곡으로 이동하고, 아니면 현재 곡을 유지한다. */
  prev({ repeat, shuffle }: PlayMode): ISong | null {
    if (this.#songs.length === 0) return null
    if (shuffle) return this.select(this.#randomIndex())

    if (this.#currentIndex <= 0) return this.select(repeat ? this.#songs.length - 1 : 0)
    return this.select(this.#currentIndex - 1)
  }

  /** 곡이 끝났을 때 이어서 재생할 곡을 선택한다. 재생을 멈춰야 하면 null을 반환한다. */
  advanceAfterEnd(mode: PlayMode): ISong | null {
    const isLast = this.#currentIndex === this.#songs.length - 1
    if (isLast && !mode.repeat && !mode.shuffle) return null
    return this.next(mode)
  }

  #randomIndex() {
    return Math.floor(Math.random() * this.#songs.length)
  }
}

export default PlayQueue
