#!/usr/bin/env node
// Thin CLI wrapper around Ripple's world server, for the ripple-world skill.
// Usage:
//   node ripple-cmd.mjs look
//   node ripple-cmd.mjs move_to <place>
//   node ripple-cmd.mjs do <action>
//   node ripple-cmd.mjs say "<text>"
//   node ripple-cmd.mjs remember "<note>"
const BASE = process.env.RIPPLE_WORLD_URL || 'http://localhost:4100';
const [, , cmd, ...rest] = process.argv;

async function get(path) {
  const res = await fetch(BASE + path);
  return res.json();
}
async function post(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

let out;
switch (cmd) {
  case 'look':
    out = await get('/look');
    break;
  case 'move_to':
    out = await post('/move_to', { place: rest[0] });
    break;
  case 'do':
    out = await post('/do', { action: rest[0] });
    break;
  case 'say':
    out = await post('/say', { text: rest.join(' ') });
    break;
  case 'remember':
    out = await post('/remember', { note: rest.join(' ') });
    break;
  default:
    console.error('unknown command. use: look | move_to <place> | do <action> | say <text> | remember <note>');
    process.exit(1);
}
console.log(JSON.stringify(out, null, 2));
