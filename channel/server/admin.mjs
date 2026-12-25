// For the grown-up who runs the channel, on the machine it runs on. The Grown-ups page on the tablet does
// everything here except make the code that connects the tablet.
//   node admin.mjs tablet                  a one-use code to type on the tablet, good for 30 minutes
//   node admin.mjs invite "Name to show"   a one-use link, good for 3 days
//   node admin.mjs list | remove <id> | pause | resume | erase --yes
import { openStore } from './store.mjs';

const { CHANNEL_DIR: dir, CHANNEL_ORIGIN: origin } = process.env;
const [command, value] = process.argv.slice(2);
const stop = (why) => { console.error(why); process.exit(1); };
if (!dir || !origin) stop('Set CHANNEL_DIR and CHANNEL_ORIGIN first.');
process.umask(0o077);
const store = openStore(dir);
if (command === 'invite') {
  if (!value || !value.trim() || value.length > 30) stop('Give the name to show, up to 30 letters.');
  const made = store.addCode('invite', value) || stop('Someone already has that name, or an invite for it is waiting.');
  // After the #, so the code never reaches a server log or a link preview.
  console.log(`${origin}/#join=${made.code}`);
} else if (command === 'tablet') console.log(store.addCode('tablet').code);
else if (command === 'list') for (const m of store.read().members) console.log(m.id, m.name);
else if (command === 'remove') console.log(store.removeMember(value) ? 'Removed. They are signed out everywhere, and their comments and hearts are gone.' : stop('No one has that id. Try: list'));
else if (command === 'pause' || command === 'resume') { store.change((s) => { s.paused = command === 'pause'; }); console.log(command === 'pause' ? 'Paused. Nobody can see or send anything.' : 'Sharing is back on.'); }
else if (command === 'erase' && value === '--yes') { store.erase(); console.log('Everything on the channel is deleted.'); }
else stop('Use: tablet, invite "Name", list, remove <id>, pause, resume, erase --yes');
