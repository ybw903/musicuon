import { Buffer } from 'buffer'
import { parseWebStream, type IAudioMetadata, type IFormat } from 'music-metadata'
import type { IStorage } from '@musicuon/storage'
import PlayQueue from './PlayQueue'
import type { PlayMode } from './types'
import type { EventBus, PlayerWindow, ToFileSrc } from './ports'

export interface PlayListOptions {
  storage: IStorage
  events: EventBus
  playerWindow: PlayerWindow
  toFileSrc: ToFileSrc
  onUpdateList: (list: ISong[]) => void
}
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

class PlayList {
  #queue = new PlayQueue()
  #initLoad: boolean = false
  #storage: IStorage
  #events: EventBus
  #options: PlayListOptions

  constructor(options: PlayListOptions) {
    this.#options = options
    this.#storage = options.storage
    this.#events = options.events

    this.#bindListeners()
  }

  async #bindListeners() {
    // TODO: use command pattern

    // 플레이어 창이 이벤트를 받을 준비를 마치면 현재 곡을 전달한다.
    await this.#events.listen('player_ready', () => {
      if (this.#queue.current) this.#playSong(this.#queue.current)
    })

    await this.#events.listen<PlayMode>('next_song_request', (mode) => {
      const song = this.#queue.next(mode)
      if (song) this.#playSong(song)
    })

    await this.#events.listen<PlayMode>('prev_song_request', (mode) => {
      const song = this.#queue.prev(mode)
      if (song) this.#playSong(song)
    })

    await this.#events.listen<PlayMode>('song_ended', (mode) => {
      const song = this.#queue.advanceAfterEnd(mode)
      if (song) {
        this.#playSong(song)
      } else {
        this.#events.emit('stop_playback', { song: this.#queue.current })
      }
    })

    await this.#events.listen<ISong>('update_song_metadata', async ({ id, src }) => {
      const targetSong = this.#queue.songs.find((song) => song.id === id)
      if (!targetSong) return

      const metadata = await this.#parseSongMetadata(src)
      const updatedTargetSong = this.#mergeWithMetadata(targetSong, metadata)

      this.#storage.update(targetSong.id, Buffer.from(JSON.stringify(updatedTargetSong)))
      this.#queue.update(updatedTargetSong)
      this.#notifyUpdateList()

      if (this.#queue.current?.id === id) {
        this.#events.emit('current_song_updated', { song: updatedTargetSong })
      }
    })
  }

  async add(path: string) {
    const key = String(new Date().valueOf())

    const src = this.#options.toFileSrc(path)
    const metadata = await this.#parseSongMetadata(src)

    const name = path.split('/').pop()

    if (!name) {
      throw new Error('invalid path!')
    }

    const song = this.#mergeWithMetadata(
      {
        id: key,
        src,
        path,
        name
      },
      metadata
    )

    await this.#storage.set(key, Buffer.from(JSON.stringify(song)))
    this.#queue.add(song)
    this.#notifyUpdateList()

    if (this.#queue.songs.length === 1) {
      this.#playSong(this.#queue.select(0))
    }
  }

  async remove(idx: number) {
    const { id } = this.#queue.songs[idx]
    await this.#storage.remove(id)

    // 저장소에서 삭제하는 동안 목록이 바뀔 수 있으므로 위치를 다시 찾는다.
    const removedIdx = this.#queue.songs.findIndex((song) => song.id === id)
    if (removedIdx === -1) return

    const { currentRemoved } = this.#queue.remove(removedIdx)
    this.#notifyUpdateList()

    if (!currentRemoved) return

    if (this.#queue.current) {
      this.#playSong(this.#queue.current)
    } else {
      this.#events.emit('stop_playback', { song: null })
    }
  }

  /** 플레이어 창이 없으면 창을 연다. 새로 열린 창은 player_ready를 보낸 뒤 곡을 받는다. */
  async selectSong(idx: number) {
    this.#playSong(this.#queue.select(idx))

    await this.#options.playerWindow.open()
  }

  swapSongPosition(idxA: number, idxB: number) {
    this.#queue.swap(idxA, idxB)
    this.#notifyUpdateList()
  }

  clear() {
    this.#queue.load([])
  }

  length() {
    return this.#queue.songs.length
  }

  getPlayList() {
    return this.#queue.songs
  }

  async loadList() {
    // getAll은 DbStorage만 구현하며, 행마다 JSON 문자열을 반환한다.
    if (this.#storage.getAll) {
      const list = await this.#storage.getAll()
      this.#queue.load(
        list.map((stored: any) => {
          const bufferJson = JSON.parse(stored.value)
          return { id: stored.id, ...JSON.parse(Buffer.from(bufferJson.data).toString()) }
        })
      )
    } else {
      const keys = await this.#storage.keys()

      const list = []
      for (const key of keys) {
        const buffer = await this.#storage.get(key)
        if (buffer) {
          list.push({ id: key, ...(buffer.toJSON() as unknown as Omit<ISong, 'id'>) })
        }
      }
      this.#queue.load(list)
    }

    this.#initLoad = true
  }

  isInitLoad() {
    return this.#initLoad
  }

  #playSong(song: ISong) {
    this.#events.emit('play_song', { song })
  }

  #notifyUpdateList() {
    this.#options.onUpdateList(this.#queue.songs)
  }

  async #parseSongMetadata(src: string) {
    const response = await fetch(src)

    const contentLength = response.headers.get('Content-Length')
    const size = contentLength ? parseInt(contentLength, 10) : undefined

    const metadata = await parseWebStream(response.body, {
      mimeType: response.headers.get('Content-Type') || '',
      size
    })

    return metadata
  }

  #mergeWithMetadata(song: Partial<ISong>, metadata: IAudioMetadata) {
    return {
      ...song,
      title: metadata.common.title || '',
      artist: metadata.common.artist || '',
      album: metadata.common.album || '',
      year: metadata.common.year || 0,
      format: metadata.format
    } as ISong
  }
}

export default PlayList
