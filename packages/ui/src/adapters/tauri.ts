import { listen, emit } from '@tauri-apps/api/event'
import { convertFileSrc, invoke, type InvokeArgs } from '@tauri-apps/api/core'
import { Webview } from '@tauri-apps/api/webview'
import type {
  AppEvents,
  Artwork,
  EventBus,
  PlayerWindow,
  SongMetadata,
  ToFileSrc
} from '@musicuon/core'

/** 프런트엔드가 호출하는 Rust 커맨드(src-tauri/src)의 인자와 반환 타입. */
interface Commands {
  open_audio_player_window: { args: void; result: void }
  get_artwork_metadata: { args: { request: { path: string } }; result: Artwork | null }
  write_metadata: { args: { song: SongMetadata }; result: void }
}

type CommandName = keyof Commands
type CommandArgs<K extends CommandName> = Commands[K]['args'] extends void
  ? []
  : [args: Commands[K]['args']]

export function invokeCommand<K extends CommandName>(
  name: K,
  ...args: CommandArgs<K>
): Promise<Commands[K]['result']> {
  return invoke(name, args[0] as InvokeArgs | undefined)
}

export const tauriEventBus: EventBus = {
  listen: (name, handler) => listen<AppEvents[typeof name]>(name, (evt) => handler(evt.payload)),
  emit: (name, ...payload) => emit(name, payload[0])
}

export const tauriPlayerWindow: PlayerWindow = {
  async open() {
    const audioPlayerWebview = await Webview.getByLabel('audio-player')
    if (!audioPlayerWebview) await invokeCommand('open_audio_player_window')
  }
}

export const toTauriFileSrc: ToFileSrc = (path) => convertFileSrc(path)
