export type Message = { role: string; content: string };
export type ModelRequest = {
  id: string; messages: Message[]; apiKey: string; provider: string; model: string; baseUrl?: string;
};
export type ModelResult = { success: true; content: string } | {
  success: false; error: string;
  code: 'config' | 'http' | 'limit' | 'format' | 'empty' | 'timeout' | 'cancelled' | 'network';
};

declare global {
  interface Window {
    electronAPI: {
      apiCall: (params: ModelRequest) => Promise<ModelResult>;
      cancelCall: (id: string) => Promise<void>;
      getCursorPos: () => Promise<{ x: number; y: number }>;
      setHoverMode: (active: boolean) => Promise<boolean>;
      showPopup: (data: { text: string; position?: { x: number; y: number } }) => Promise<boolean>;
      onClipboardText: (callback: (data: { text: string; position: { x: number; y: number } }) => void) => () => void;
      onHoverModeChanged: (callback: (active: boolean) => void) => () => void;
      showSystemPopup: (data: { term: string; contentHtml: string; apiConfig: { apiKey: string; provider: string; model: string; baseUrl: string } }) => Promise<boolean>;
      takeScreenshot: () => Promise<{
        dataUrl?: string;
        displayBounds?: { x: number; y: number; width: number; height: number };
        cursorPos?: { x: number; y: number };
        error?: string;
      }>;
      startOcr: () => Promise<boolean>;
      stopOcr: () => Promise<boolean>;
      onAddDictEntry: (cb: (data: { term: string; definition: string }) => void) => () => void;
      onOcrWord: (callback: (data: { text: string; position: { x: number; y: number } }) => void) => () => void;
    };
  }
}
