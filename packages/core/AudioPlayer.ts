import AudioVisualizer from './AudioVisualizer'
import AudioEqualizer from './AudioEqualizer'
import type { ISong, PlayMode } from './types'
import type { EventBus } from './ports'

export interface AudioEvent extends Event {
  target: EventTarget & HTMLAudioElement
}

interface PlayListHandlers {
  onPlaySong: (song: ISong) => void
  /** 곡이 남아 있으면 마지막으로 재생한 곡을, 목록이 비었으면 null을 전달한다. */
  onStop: (song: ISong | null) => void
  onUpdateSong: (song: ISong) => void
}

class AudioPlayer {
  #volume: number = 1
  #ctx?: AudioContext
  #gainNode?: GainNode

  #analyserNode?: AnalyserNode
  #source?: MediaElementAudioSourceNode
  #audioElement: HTMLAudioElement
  #playing: boolean = false
  #initSource: boolean = false
  #currentTime: number = 0
  #duration: number = 0

  #song: ISong | null = null
  #events: EventBus
  #audioVisualizer?: AudioVisualizer
  #audioEqualizer?: AudioEqualizer
  #visualCanvasElement?: HTMLCanvasElement

  repeatPlay: boolean = false
  shufflePlay: boolean = false

  constructor({
    events,
    options
  }: {
    events: EventBus
    options?: {
      visualCanvasElement?: HTMLCanvasElement
      onEndedAudio?: (evt: AudioEvent) => void
      onLoadedMetaData?: (evt: AudioEvent) => void
      onCurrentTime?: (evt: AudioEvent) => void
    }
  }) {
    this.#events = events
    this.#audioElement = new Audio()

    this.#audioElement.addEventListener('loadedmetadata', (evt) => {
      options?.onLoadedMetaData?.(evt as AudioEvent)
    })

    this.#audioElement.addEventListener('timeupdate', (evt) => {
      options?.onCurrentTime?.(evt as AudioEvent)
    })

    this.#audioElement.addEventListener('ended', async (evt) => {
      options?.onEndedAudio?.(evt as AudioEvent)
    })

    if (options?.visualCanvasElement) {
      this.#visualCanvasElement = options?.visualCanvasElement
    }
  }

  /** 재생 목록 창의 이벤트를 등록한 뒤, 곡을 받을 준비가 됐다고 알린다. */
  async connectPlayList({ onPlaySong, onStop, onUpdateSong }: PlayListHandlers) {
    await this.#events.listen<{ song: ISong }>('play_song', ({ song }) => onPlaySong(song))
    await this.#events.listen<{ song: ISong | null }>('stop_playback', ({ song }) => onStop(song))
    await this.#events.listen<{ song: ISong }>('current_song_updated', ({ song }) =>
      onUpdateSong(song)
    )
    await this.#events.emit('player_ready')
  }

  load(song: ISong | null) {
    if (song?.id === this.#song?.id) return
    this.#song = song

    if (song) {
      this.#audioElement.src = song.src
    } else {
      this.#audioElement.removeAttribute('src')
      this.#audioElement.load()
    }
  }

  async play() {
    if (!this.#song) return

    if (!this.#ctx) {
      this.#initAudioContext()
    }

    if (this.#ctx?.state === 'suspended') {
      await this.#ctx?.resume()
    }

    if (this.#audioElement) {
      this.#audioElement.play()
      this.#playing = true
    }

    if (this.#visualCanvasElement && this.#audioVisualizer) {
      this.#audioVisualizer.startDraw()
    }
  }

  async pause() {
    if (!this.#ctx) {
      this.#initAudioContext()
    }

    if (this.#ctx?.state === 'running') {
      await this.#ctx?.suspend()
    }

    this.#audioElement?.pause()
    this.#audioVisualizer?.stopDraw()
    this.#playing = false
  }

  requestNextSong() {
    return this.#events.emit('next_song_request', this.#playMode)
  }

  requestPrevSong() {
    return this.#events.emit('prev_song_request', this.#playMode)
  }

  notifySongEnded() {
    return this.#events.emit('song_ended', this.#playMode)
  }

  get #playMode(): PlayMode {
    return { repeat: this.repeatPlay, shuffle: this.shufflePlay }
  }

  volume(vol?: number) {
    if (vol === undefined) {
      return this.#volume
    }

    if (!this.#ctx) {
      this.#initAudioContext()
    }

    this.#volume = vol
    this.#gainNode?.gain.setValueAtTime(vol, this.#ctx?.currentTime || 0)
    return this.#volume
  }

  playtime(time?: number) {
    if (time === undefined) {
      return this.#currentTime
    }

    this.#currentTime = time

    if (!this.#audioElement) return
    this.#audioElement.currentTime = time
  }

  filterGain(filterIndex: number, gain: number) {
    this.#audioEqualizer?.onFilterGain(filterIndex, gain)
  }

  getDuration() {
    return this.#duration
  }

  setDuration(duration: number) {
    this.#duration = duration
  }

  setCurrentTime(currentTime: number) {
    this.#currentTime = currentTime
  }

  // https://developer.chrome.com/blog/autoplay?hl=ko#webaudio...
  #initAudioContext() {
    if (typeof window.AudioContext !== 'undefined') {
      this.#ctx = new AudioContext()
    } else if (typeof window.webkitAudioContext !== 'undefined') {
      this.#ctx = new window.webkitAudioContext()
    }

    if (this.#ctx?.createGain) {
      this.#gainNode = this.#ctx.createGain()
    } else if (this.#ctx?.createGainNode) {
      this.#gainNode = this.#ctx.createGainNode()
    }

    this.#source = this.#ctx?.createMediaElementSource(this.#audioElement)

    // TODO: add context initialization error
    this.#audioEqualizer = new AudioEqualizer(this.#ctx!)
    this.#audioEqualizer.connectFirstFilterNode(this.#source!)
    this.#audioEqualizer.connectLastFilterNode(this.#gainNode!)

    if (this.#visualCanvasElement) {
      this.#analyserNode = this.#ctx?.createAnalyser()
      this.#audioVisualizer = new AudioVisualizer(this.#visualCanvasElement, this.#analyserNode)
    }

    if (this.#analyserNode) {
      this.#gainNode?.connect(this.#analyserNode)
    }

    if (this.#gainNode) {
      this.#gainNode.gain.value = 1
    }

    if (this.#ctx?.destination) {
      if (this.#analyserNode) {
        this.#analyserNode?.connect(this.#ctx.destination)
      } else {
        this.#gainNode?.connect(this.#ctx?.destination)
      }
    }
  }

  isPlaying() {
    return this.#playing
  }

  isInitSource() {
    return this.#initSource
  }
}

export default AudioPlayer
