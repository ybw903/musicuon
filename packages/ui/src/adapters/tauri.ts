import { listen, emit } from '@tauri-apps/api/event'
import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { Webview } from '@tauri-apps/api/webview'
import type { EventBus, PlayerWindow, ToFileSrc } from '@musicuon/core'

export const tauriEventBus: EventBus = {
  listen: (name, handler) => listen(name, (evt) => handler(evt.payload as never)),
  emit: (name, payload) => emit(name, payload)
}

export const tauriPlayerWindow: PlayerWindow = {
  async open() {
    const audioPlayerWebview = await Webview.getByLabel('audio-player')
    if (!audioPlayerWebview) await invoke('open_audio_player_window')
  }
}

export const toTauriFileSrc: ToFileSrc = (path) => convertFileSrc(path)
