import os from 'node:os';
import QRCode from 'qrcode';
import type { NetworkInfo, ServerInfo } from '../shared/types';
import type { GameSession } from './games';

const VIRTUAL = /^(utun|awdl|llw|bridge|vboxnet|vmnet|docker|br-|veth|tun|tap|zt|tailscale|virbr|anpi|ap\d)/i;

function score(name: string, address: string): number {
  let s = 0;
  if (address.startsWith('192.168.')) s += 30;
  else if (address.startsWith('10.')) s += 20;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) s += 10;
  if (/^(en|eth|wlan|wl|wi-?fi)/i.test(name)) s += 15;
  if (VIRTUAL.test(name)) s -= 40;
  return s;
}

export function lanAddresses(): string[] {
  const found: { name: string; address: string }[] = [];
  for (const [name, infos] of Object.entries(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      const family = info.family as string | number;
      if ((family === 'IPv4' || family === 4) && !info.internal) found.push({ name, address: info.address });
    }
  }
  found.sort((a, b) => score(b.name, b.address) - score(a.name, a.address));
  return [...new Set(found.map((f) => f.address))];
}

export function serverInfo(port: number): ServerInfo {
  const addresses = lanAddresses();
  const primary = process.env.PUBLIC_HOST || addresses[0] || 'localhost';
  return { port, addresses, primary, homeUrl: `http://${primary}:${port}` };
}

export function gameLinks(info: ServerInfo, code: string): NetworkInfo {
  return { ...info, hostUrl: `${info.homeUrl}/host/${code}`, displayUrl: `${info.homeUrl}/display/${code}` };
}

export async function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    margin: 1,
    width: 512,
    errorCorrectionLevel: 'M',
    color: { dark: '#2a0206', light: '#fff8e7' },
  });
}

export async function printBanner(info: ServerInfo, games: GameSession[], recovered: number, mode: string) {
  const gold = (s: string) => `\x1b[33m${s}\x1b[0m`;
  const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
  const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
  const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
  const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;

  const only = games.length === 1 ? games[0] : null;
  const links = only ? gameLinks(info, only.code) : null;

  let qr = '';
  try {
    qr = await QRCode.toString(links?.hostUrl ?? info.homeUrl, { type: 'terminal', small: true });
  } catch {
    /* ignore */
  }

  const line = red('═'.repeat(62));
  const out = [
    '',
    line,
    `  ${gold(bold('🎄  PERA O BAYONG?'))}  ${green('— Family Christmas Edition')}  ${dim(`(${mode})`)}`,
    line,
    '',
    ...(only && links
      ? [
          `  ${bold('📺  TV / Projector display:')}  ${gold(links.displayUrl)}`,
          `  ${bold('📱  Host controller:       ')}  ${gold(links.hostUrl)}`,
          `  ${bold('🎟️   Game code:             ')}  ${green(bold(only.code))}`,
          `  ${bold('🔑  Host PIN:              ')}  ${green(bold(only.settings.pin))}`,
          `  ${bold('➕  Create or join a game: ')}  ${gold(info.homeUrl)}`,
        ]
      : [
          `  ${bold('➕  Create or join a game: ')}  ${gold(info.homeUrl)}`,
          `  ${bold(`🎟️   Games (${games.length}):`)}`,
          ...games.map(
            (g) => `       ${green(bold(g.code))}   PIN ${green(g.settings.pin.padEnd(8))}  ${g.settings.familyName || dim('(no family name)')}`,
          ),
        ]),
    `  ${bold('🏠  On this computer:      ')}  ${gold(`http://localhost:${info.port}`)}`,
    '',
    info.addresses.length > 1 ? `  ${dim('Other addresses: ' + info.addresses.slice(1).join(', '))}` : '',
    info.addresses.length === 0 ? `  ${red('No Wi-Fi/LAN address found — connect this computer to the party Wi-Fi.')}` : '',
    `  ${dim(recovered > 0 ? `Recovered ${recovered} saved game${recovered === 1 ? '' : 's'}.` : 'Started a fresh game with the sample prizes.')}`,
    '',
    `  ${bold(only ? 'Scan to open the host controller on your phone:' : 'Scan to create or join a game on your phone:')}`,
    qr
      .split('\n')
      .map((l) => '    ' + l)
      .join('\n'),
    `  ${dim('Phone and TV computer must be on the same Wi-Fi. Press Ctrl+C to stop.')}`,
    line,
    '',
  ];
  console.log(out.filter((l) => l !== '').join('\n').replace(/\n{3,}/g, '\n\n'));
}
