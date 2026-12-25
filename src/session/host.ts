import type { SaveData } from '../state/save';
import type { Connect } from './online';

/** Finding the host of shared farms, which is wherever the game itself came from. */
const at = (path: string) => new URL(`farms${path}`, document.baseURI);

/** Shares a copy of this device's farm. Null if the host could not be reached. */
export async function shareFarm(save: SaveData): Promise<{ code: string; key: string } | null> {
  try {
    const reply = await fetch(at(''), { method: 'POST', body: JSON.stringify({ world: save.world, me: save.me }) });
    return reply.ok ? ((await reply.json()) as { code: string; key: string }) : null;
  } catch {
    return null;
  }
}

/** Whose farm it is and who is there now, `missing` if there is none, or null if the host could not be reached. */
export async function askAbout(code: string): Promise<{ farm: string; here: string[] } | 'missing' | null> {
  try {
    const reply = await fetch(at(`/${code}`));
    if (reply.status === 404) return 'missing';
    return reply.ok ? ((await reply.json()) as { farm: string; here: string[] }) : null;
  } catch {
    return null;
  }
}

export function lineTo(code: string): Connect {
  const url = at(`/${code}/live`);
  url.protocol = url.protocol.replace('http', 'ws');
  return (on) => {
    const socket = new WebSocket(url);
    socket.addEventListener('open', () => on.open());
    socket.addEventListener('message', (e) => on.text(String(e.data)));
    socket.addEventListener('close', () => on.closed());
    return {
      send: (text) => {
        if (socket.readyState === WebSocket.OPEN) socket.send(text);
      },
      close: () => socket.close(),
    };
  };
}
