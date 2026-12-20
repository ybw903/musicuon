import { get, writable } from 'svelte/store'
import { AudioPlayer, type ISong, type Artwork, EQ_FREQUENCIES } from '@musicuon/core'
import { invoke } from '@tauri-apps/api/core'
import { tauriEventBus } from '../adapters/tauri'

function createAudioPlayerStore() {
  let audioRef: HTMLAudioElement | null = null

  const audioPlayerManager = writable<AudioPlayer | null>(null)

  const isPlaying = writable(false)
  const volume = writable(1)
  const filterGains = writable<number[]>(EQ_FREQUENCIES.map(() => 0))

  const currentTime = writable(0)
  const duration = writable(0)
  const currentSong = writable<ISong | null>(null)
  const currentSongArtwork = writable<Artwork | null>(null)

  const repeatPlay = writable(false)
  const shufflePlay = writable(false)

  const isSeeking = writable(false)

  const init = async (options: { options?: { visualCanvasElement?: HTMLCanvasElement } } = {}) => {
    const audioPlayer = new AudioPlayer({
      events: tauriEventBus,
      options: {
        ...options.options,
        onEndedAudio,
        onLoadedMetaData,
        onCurrentTime
      }
    })

    audioPlayerManager.set(audioPlayer)

    await audioPlayer.connectPlayList({ onPlaySong, onStop, onUpdateSong })
  }

  async function onPlaySong(song: ISong) {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    currentSong.set(song)
    loadArtwork(song)

    await $audioPlayerManager.pause()
    // 일시정지를 기다리는 동안 다른 곡을 받았으면 나중에 받은 곡만 재생한다.
    if (get(currentSong)?.id !== song.id) return

    $audioPlayerManager.load(song)
    await onPlay()
  }

  async function onStop(song: ISong | null) {
    isPlaying.set(false)
    if (song) return

    currentSong.set(null)
    currentSongArtwork.set(null)
    currentTime.set(0)
    duration.set(0)

    const $audioPlayerManager = get(audioPlayerManager)
    await $audioPlayerManager?.pause()
    if (get(currentSong) === null) $audioPlayerManager?.load(null)
  }

  function onUpdateSong(song: ISong) {
    if (get(currentSong)?.id !== song.id) return

    currentSong.set(song)
    loadArtwork(song)
  }

  async function loadArtwork(song: ISong) {
    const artwork = await invoke<Artwork | null>('get_artwork_metadata', {
      request: {
        path: song.path
      }
    })
    if (get(currentSong) === song) currentSongArtwork.set(artwork)
  }

  async function onPlay() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')
    if (!get(currentSong)) return

    await $audioPlayerManager.play()
    isPlaying.set(true)
  }

  async function onPause() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    await $audioPlayerManager.pause()
    isPlaying.set(false)
  }

  async function onPrev() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    await $audioPlayerManager.requestPrevSong()
  }

  async function onNext() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    await $audioPlayerManager.requestNextSong()
  }

  async function onEndedAudio() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    await $audioPlayerManager.notifySongEnded()
  }

  function onCurrentTime(
    evt: Event & {
      target: EventTarget & HTMLAudioElement
    }
  ) {
    if (get(isSeeking)) return

    currentTime.set(evt.target.currentTime)
  }

  function onLoadedMetaData(
    evt: Event & {
      target: EventTarget & HTMLAudioElement
    }
  ) {
    duration.set(evt.target.duration)
  }

  function onPlayTime(playTime: number) {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    onPause().then(() => {
      currentTime.set(playTime)
      $audioPlayerManager.playtime(playTime)
      onPlay()
      isSeeking.set(false)
    })
  }

  function onVolume(
    evt: Event & {
      currentTarget: EventTarget & HTMLInputElement
    }
  ) {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    volume.set(Number(evt.currentTarget.value) / 100)
    $audioPlayerManager.volume(Number(evt.currentTarget.value) / 100)
  }

  function onFilterGain(filterIndex: number, gain: number) {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    $audioPlayerManager.filterGain(filterIndex, gain)
  }

  function onRepeatPlay() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    repeatPlay.update((prev) => !prev)
    $audioPlayerManager.repeatPlay = get(repeatPlay)
  }

  function onShufflePlay() {
    const $audioPlayerManager = get(audioPlayerManager)
    if (!$audioPlayerManager) throw new Error('Store needs to be initialized!')

    shufflePlay.update((prev) => !prev)
    $audioPlayerManager.shufflePlay = get(shufflePlay)
  }

  return {
    init,

    audioPlayerManager,

    isPlaying,
    volume,
    currentTime,
    duration,
    currentSong,
    currentSongArtwork,
    repeatPlay,
    shufflePlay,
    isSeeking,
    filterGains,

    onPlay,
    onPause,
    onPrev,
    onNext,
    onEndedAudio,
    onCurrentTime,
    onLoadedMetaData,
    onPlayTime,
    onVolume,
    onRepeatPlay,
    onShufflePlay,
    onFilterGain
  }
}

export type AudioPlayerStore = ReturnType<typeof createAudioPlayerStore>
export default createAudioPlayerStore
