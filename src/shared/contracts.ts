export type Message = { role: string; content: string };
export type ModelRequest = {
  id: string; messages: Message[]; apiKey: string; provider: string; model: string; baseUrl?: string;
};
export type ModelResult = { success: true; content: string } | {
  success: false; error: string;
  code: 'config' | 'http' | 'limit' | 'format' | 'empty' | 'timeout' | 'cancelled' | 'network';
};

export type Source = 'clipboard' | 'ocr' | 'ppt';
export type Capture = { text: string; position: { x: number; y: number } };
export type Lookup = {
  id: string; term: string; source: Source; course: string; context: string;
  documentName?: string; slidePath?: string; position: Capture['position']; loading: boolean;
  error?: string; saved: boolean; history: Message[];
};
export type PopupView = Pick<Lookup, 'id' | 'term' | 'source' | 'position' | 'loading' | 'error' | 'saved' | 'history'>;
export type Action = { id: string; kind: 'close' | 'collect' | 'ask'; question?: string };

export type Mode = 'clipboard' | 'ocr';
export type Modes = Record<Mode, boolean> & { revision: number; error?: string };

declare global {
  interface Window {
    electronAPI: {
      apiCall: (params: ModelRequest) => Promise<ModelResult>;
      cancelCall: (id: string) => Promise<void>;
      showSystemPopup: (view: PopupView) => Promise<boolean>;
      hideSystemPopup: (id: string) => Promise<void>;
      onPopupAction: (cb: (action: Action) => void) => () => void;
      onClipboardText: (cb: (data: Capture) => void) => () => void;
      getModes(): Promise<Modes>;
      setMode(name: Mode, enabled: boolean): Promise<Modes>;
      onModes(cb: (value: Modes) => void): () => void;
      onOcrWord: (callback: (data: { text: string; position: { x: number; y: number } }) => void) => () => void;
    };
  }
}
