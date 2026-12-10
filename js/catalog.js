// Tax Games catalog: every game on the site, its categories, thumbnail and help text.
// To add a partner game (GameDistribution, GamePix...), add an entry with `embed: 'https://their-embed-url'`
// instead of `src`. It then opens on the game page with the Tax Games loading screen like the rest.
(function () {
  'use strict';
  const CATS = [
    { id: 'multiplayer', name: 'Multiplayer', icon: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z' },
    { id: 'racing', name: 'Racing', icon: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z' },
    { id: 'sports', name: 'Sports', icon: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 3.3l1.35-.95c1.82.56 3.37 1.76 4.38 3.34l-.39 1.34-1.35.46L13 6.7V5.3zm-3.35-.95L11 5.3v1.4L7.01 9.49l-1.35-.46-.39-1.34a8.103 8.103 0 0 1 4.38-3.34zM7.08 17.11l-1.14.1C4.73 15.81 4 13.99 4 12c0-.12.01-.23.02-.35l1-.73 1.38.48 1.46 4.34-.78 1.37zm7.42 2.48c-.79.26-1.63.41-2.5.41s-1.71-.15-2.5-.41l-.69-1.49.64-1.1h5.11l.64 1.11-.7 1.48zM14.27 15H9.73l-1.350-4.02L12 8.44l3.63 2.54L14.27 15zm3.79 2.21l-1.14-.1-.79-1.37 1.46-4.34 1.39-.47 1 .73c.01.11.02.22.02.34 0 1.99-.73 3.81-1.94 5.21z' },
    { id: 'action', name: 'Action', icon: 'M7 5h10v2h2V3c0-1.1-.9-1.99-2-1.99L7 1c-1.1 0-2 .9-2 2v4h2V5zm8.41 11.59L20 12l-4.59-4.59L14 8.83 17.17 12 14 15.17l1.41 1.42zM10 15.17L6.83 12 10 8.83 8.59 7.41 4 12l4.59 4.59L10 15.17zM17 19H7v-2H5v4c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2v-4h-2v2z' },
    { id: 'board', name: 'Board', icon: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM11 19H5v-6h6v6zm0-8H5V5h6v6zm8 8h-6v-6h6v6zm0-8h-6V5h6v6z' },
    { id: 'puzzle', name: 'Puzzle', icon: 'M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-1.99.9-1.99 2v3.8H3.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7 1.49 0 2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z' },
    { id: 'arcade', name: 'Arcade', icon: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4-3c-.83 0-1.5-.67-1.5-1.5S18.67 9 19.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z' },
    { id: 'winter', name: 'Winter', icon: 'M22 11h-4.17l3.24-3.24-1.41-1.42L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.930 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.42L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.42L17.83 13H22z' },
    { id: 'casual', name: 'Casual', icon: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z' },
  ];
  const kitHelp = ['<kbd>Esc</kbd> pause', '<kbd>M</kbd> sound'];
  const GAMES = [
    { id: 'kart', title: 'Kart Racing', src: 'play/kart.html', cats: ['racing'], hot: true, mp: true, color: '#ff2e63',
      desc: 'Race five AI karts and your friends on Sunny Circuit, Canyon Loop and Neon Night. Drift through corners to charge a boost, grab item boxes and fire rockets or drop oil.',
      controls: ['<kbd>W</kbd><kbd>S</kbd> drive and brake', '<kbd>A</kbd><kbd>D</kbd> steer', 'Hold <kbd>Space</kbd> while turning to drift', '<kbd>E</kbd> use item'].concat(kitHelp) },
    { id: 'highway', title: 'Highway Rush', src: 'play/highway.html', cats: ['racing'], hot: true, mp: true, color: '#ff9a6a',
      desc: 'Weave a sports car, muscle car or superbike through endless traffic over bridges and through tunnels. Close passes fill your nitro and chain into combos.',
      controls: ['<kbd>W</kbd> gas, <kbd>S</kbd> brake', '<kbd>A</kbd><kbd>D</kbd> steer', '<kbd>Shift</kbd> nitro', '<kbd>H</kbd> horn'].concat(kitHelp) },
    { id: 'peak', title: 'Peak Rush', src: 'play/peak.html', cats: ['sports', 'winter'], hot: true, color: '#2f7fd6',
      desc: 'Freestyle skiing on four mountains. Spin, flip, grab and slide rails in the terrain park, race the slalom gates, or ride under the northern lights.',
      controls: ['<kbd>A</kbd><kbd>D</kbd> turn and spin', '<kbd>W</kbd> tuck / front flip', '<kbd>S</kbd> brake / back flip', 'Hold <kbd>Space</kbd> to crouch, release to jump'] },
    { id: 'skate', title: 'Skate Park', src: 'play/skate.html', cats: ['sports'], mp: true, color: '#ffa36c',
      desc: 'Kickflips, grabs, grinds and manuals in a city plaza and a sunset bowl. Find the S-K-A-T-E letters in a two-minute session or just free skate.',
      controls: ['<kbd>W</kbd> push', '<kbd>A</kbd><kbd>D</kbd> turn and spin', '<kbd>Space</kbd> ollie', '<kbd>J</kbd><kbd>K</kbd><kbd>L</kbd> flips', '<kbd>Shift</kbd> manual'].concat(kitHelp) },
    { id: 'golf', title: 'Mini Golf', src: 'play/golf.html', cats: ['sports', 'casual'], mp: true, color: '#5fae45',
      desc: 'Nine crazy holes by the sea: a windmill, a ramp jump, a loop, a volcano and a castle. Play the full course or a quick three-hole round with friends.',
      controls: ['Drag back and let go to putt', 'Or <kbd>A</kbd><kbd>D</kbd> aim and hold <kbd>Space</kbd>'].concat(kitHelp) },
    { id: 'hockey', title: 'Ice Shootout', src: 'play/hockey.html', cats: ['sports', 'winter'], mp: true, color: '#3a6aa8',
      desc: 'Pond hockey one on one. Deke the goalie and pick your corner, or switch sides and stop every shot. The goalie gets better every three goals.',
      controls: ['<kbd>W</kbd><kbd>S</kbd> skate', '<kbd>A</kbd><kbd>D</kbd> deke', 'Aim with the mouse, hold click and release to shoot'].concat(kitHelp) },
    { id: 'snowball', title: 'Snowball Fight', src: 'play/snowball.html', cats: ['action', 'winter'], mp: true, color: '#4aa3df',
      desc: 'Hold your snow fort against waves of kids. Duck to reload, watch for the red warning, and grab presents for giant snowballs and rapid fire.',
      controls: ['Aim with the mouse, click to throw', 'Hold <kbd>Space</kbd> to duck and pack snow'].concat(kitHelp) },
    { id: 'sled', title: 'Sled Rush', src: 'play/sled.html', cats: ['racing', 'winter', 'arcade'], mp: true, color: '#ff9a6b',
      desc: 'Endless downhill sledding. Dodge trees, flatten snowmen, flip off ramps and grab coins in a sixty second gold rush.',
      controls: ['<kbd>A</kbd><kbd>D</kbd> steer', '<kbd>W</kbd> tuck, <kbd>S</kbd> brake', '<kbd>Space</kbd> jump, then flip and spin in the air'].concat(kitHelp) },
    { id: 'plane', title: 'Paper Plane', src: 'play/plane.html', cats: ['casual', 'arcade'], mp: true, color: '#ffd7b0',
      desc: 'Glide a paper plane over an endless countryside. Ride updrafts from chimneys and sparkles, thread rings for extra time and see how far you can fly.',
      controls: ['<kbd>W</kbd> dive for speed', '<kbd>S</kbd> climb', '<kbd>A</kbd><kbd>D</kbd> bank'].concat(kitHelp) },
    { id: 'wheelie', title: 'Wheelie Run', src: 'play/wheelie.html', cats: ['racing', 'arcade'], mp: true, color: '#ff6a2b',
      desc: 'Hold a wheelie along a coastal road without looping out. Keep the needle in the green sweet spot for double points.',
      controls: ['<kbd>W</kbd> throttle (lifts the front)', '<kbd>S</kbd> rear brake', '<kbd>A</kbd><kbd>D</kbd> change lanes'].concat(kitHelp) },

    // ---- new Tax Games originals ----
    { id: 'wave', title: 'Neon Wave', src: 'play/wave.html', cats: ['arcade', 'action'], mp: true, hot: true, isNew: true, color: '#b44dff',
      desc: 'Hold to rise, let go to fall. Thread a glowing arrow through zigzag tunnels, spikes, saws and pillars as the beat speeds up. One touch and it is over.',
      controls: ['<kbd>Space</kbd> / <kbd>↑</kbd> / click: hold to fly up', 'Let go to dive', '<kbd>R</kbd> instant retry'].concat(kitHelp) },

    { id: 'bow', title: 'Bow Duel', src: 'play/bow.html', cats: ['action', 'sports'], mp: true, hot: true, isNew: true, color: '#ff4d6d',
      desc: 'Drag back, let go and outshoot the archer across the valley. Mind the wind, go for headshots and send them tumbling off the cliff. Climb the tournament or duel a friend online.',
      controls: ['Drag back anywhere and release to shoot', '<kbd>↑</kbd><kbd>↓</kbd> aim, hold <kbd>Space</kbd> to draw'].concat(kitHelp) },

    // ---- open-source games, hosted in ports/ with their licenses (authors' analytics and ads removed) ----
    { id: 'billiards', title: 'Billiards', src: 'ports/billiards/index.html?ruletype=eightball&bot=TheFarJaw', cats: ['sports', 'casual'], hot: true, isNew: true, color: '#1f6fd1',
      desc: 'Real 3D pool with proper physics. Play 8-ball against a bot that does not miss much: line up your shot, set the spin and power, and clear your group before sinking the black.',
      controls: ['Drag on the table to aim', 'Drag the power bar on the cue to shoot', 'Click the cue ball widget to add spin'],
      credit: { by: 'tailuge', url: 'https://github.com/tailuge/billiards', license: 'GPL-3.0' } },
    { id: 'q1k3', title: 'Q1K3', src: 'ports/q1k3/index.html', cats: ['action'], hot: true, isNew: true, color: '#8a5a2b',
      desc: 'A tiny retro 3D shooter in the style of the 90s classics. Fight through dark castle halls with a shotgun, nailgun and grenades, and find the exit.',
      controls: ['<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move', 'Mouse aim, click to shoot', '<kbd>Space</kbd> jump', '<kbd>1</kbd>-<kbd>4</kbd> or wheel: switch weapon'],
      credit: { by: 'Dominic Szablewski (phoboslab)', url: 'https://github.com/phoboslab/q1k3', license: 'MIT' } },
    { id: 'g2048', title: '2048', src: 'ports/2048/index.html', cats: ['puzzle', 'casual'], isNew: true, color: '#edc22e',
      desc: 'Slide the tiles, merge matching numbers and reach the 2048 tile. Easy to learn, impossible to put down.',
      controls: ['<kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> slide the tiles', 'Swipe on touch screens'],
      credit: { by: 'Gabriele Cirulli', url: 'https://github.com/gabrielecirulli/2048', license: 'MIT' } },
    { id: 'hexgl', title: 'HexGL', src: 'ports/hexgl/index.html', cats: ['racing', 'action'], isNew: true, color: '#1d7fd1',
      desc: 'Futuristic anti-gravity racing at full speed. Hit the boost pads, keep off the walls and chase a faster lap time.',
      controls: ['<kbd>↑</kbd> accelerate', '<kbd>←</kbd><kbd>→</kbd> steer', '<kbd>A</kbd><kbd>D</kbd> air brakes for tight corners'],
      credit: { by: 'Thibaut Despoulain (BKcore)', url: 'https://github.com/BKcore/HexGL', license: 'MIT' } },
    { id: 'hextris', title: 'Hextris', src: 'ports/hextris/index.html', cats: ['puzzle', 'arcade'], isNew: true, color: '#e74c3c',
      desc: 'Coloured blocks fall toward a spinning hexagon. Turn it so three or more of the same colour touch before a stack reaches the edge.',
      controls: ['<kbd>←</kbd><kbd>→</kbd> or <kbd>A</kbd><kbd>D</kbd> rotate', '<kbd>↓</kbd> speed up', '<kbd>P</kbd> pause'],
      credit: { by: 'the Hextris team', url: 'https://github.com/Hextris/hextris', license: 'GPL-3.0' } },
    { id: 'tower', title: 'Tower Stack', src: 'ports/tower/index.html', cats: ['arcade', 'casual'], isNew: true, color: '#f0a04b',
      desc: 'Drop swinging blocks to build the tallest tower you can. Perfect drops give bonus points; miss three blocks and it is over.',
      controls: ['Click or tap to drop the block'],
      credit: { by: 'iamkun / BMQB', url: 'https://github.com/iamkun/tower_game', license: 'MIT' } },
    { id: 'clumsy', title: 'Clumsy Bird', src: 'ports/clumsy/index.html', cats: ['arcade', 'casual'], isNew: true, color: '#4ec0ca',
      desc: 'Flap between the pipes for as long as you can. One small bird, a very long way to go, and one bump ends the run.',
      controls: ['<kbd>Space</kbd>, click or tap to flap'],
      credit: { by: 'Ellison Leão', url: 'https://github.com/ellisonleao/clumsy-bird', license: 'GPL-3.0' } },
    { id: 'racer', title: 'Retro Racer', src: 'ports/racer/index.html', cats: ['racing', 'arcade'], isNew: true, color: '#d9488b',
      desc: 'Old-school pseudo-3D road racing over hills and around long curves. Weave through traffic and set the fastest lap.',
      controls: ['<kbd>↑</kbd> accelerate, <kbd>↓</kbd> brake', '<kbd>←</kbd><kbd>→</kbd> steer'],
      credit: { by: 'Jake Gordon', url: 'https://github.com/jakesgordon/javascript-racer', license: 'MIT' } },
    { id: 'astray', title: 'Astray', src: 'ports/astray/index.html', cats: ['puzzle', 'casual'], isNew: true, color: '#7a5c3a',
      desc: 'Roll a ball through a 3D maze and find the way out. Each level the maze gets bigger.',
      controls: ['Arrow keys or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> roll the ball'],
      credit: { by: 'wwwtyro', url: 'https://github.com/wwwtyro/Astray', license: 'Public domain' } },
    { id: 'darkroom', title: 'A Dark Room', src: 'ports/darkroom/index.html', cats: ['casual', 'puzzle'], isNew: true, color: '#3a3a3a',
      desc: 'You wake up in a cold, dark room. Light the fire. A slow-burning text adventure that grows into a village, an outfit and a whole world.',
      controls: ['Click the buttons', 'Progress saves in this browser'],
      credit: { by: 'Doublespeak Games', url: 'https://github.com/doublespeakgames/adarkroom', license: 'MPL-2.0' } },
  ];

  // GameDistribution games. They load from GameDistribution's servers with their own ads (the publisher
  // account on taxgames.eu gets a share once approved). gd() fills in the embed link and thumbnails.
  const k = (s) => s.split(' ').map((x) => '<kbd>' + x + '</kbd>').join('');
  // their image files end in .jpeg for some games and .jpg for others, and a few have no 1280x720 picture
  const JPEG = new Set(['moto-x3m', 'moto-x3m-winter', 'moto-x3m-pool', 'moto-x3m-spooky', 'eggy-car', 'basket-random', 'soccer-random', 'volley-random', 'boxing-random', 'pool-8ball', 'rooftop-snipers', 'fbwg-forest', 'fbwg-crystal', 'bob-robber-2', 'backflip-dive', 'traffic-jam-3d', 'bubble-shooter', 'block-blast']);
  const NO_WIDE = new Set(['bowmasters', 'murder-sheriff', 'backflip-dive']);
  const gd = (id, gdId, title, cats, color, desc, controls) => {
    const img = (size) => 'https://img.gamedistribution.com/' + gdId + '-' + size + (JPEG.has(id) ? '.jpeg' : '.jpg');
    return {
      id, title, cats, color, desc, controls, gd: gdId, partner: 'GameDistribution',
      embed: 'https://html5.gamedistribution.com/' + gdId + '/?gd_sdk_referrer_url=' + encodeURIComponent('https://taxgames.eu/game.html?id=' + id),
      thumb: img('512x384'),
      wide: img(NO_WIDE.has(id) ? '512x384' : '1280x720'),
    };
  };
  const arrows = 'Arrow keys to drive and lean';
  GAMES.push(
    // racing
    gd('moto-x3m', '5b0abd4c0faa4f5eb190a9a16d5a1b4c', 'Moto X3M', ['racing'], '#e8452c', 'Bike stunt racing over 25 levels of ramps, loops and traps. Flip in the air to cut your time and beat the clock.', [arrows, k('Space') + ' back to the last checkpoint']),
    gd('moto-x3m-winter', 'bcacf81441bd4c7799a622171116ea9d', 'Moto X3M 4: Winter', ['racing', 'winter'], '#3d8fd6', 'The winter edition of Moto X3M. Icy tracks full of deadly traps, and flips earn you extra seconds. Get three stars to unlock new riders.', [arrows]),
    gd('moto-x3m-pool', 'f804d079d19f44d3b951ead4588e974a', 'Moto X3M Pool Party', ['racing'], '#21a7c9', 'Moto X3M at the pool party: water slides, beach balls and huge jumps between you and the finish line.', [arrows]),
    gd('moto-x3m-spooky', 'b8a342904608470a9f3382337aca3558', 'Moto X3M Spooky Land', ['racing'], '#7b3fb5', 'The Halloween edition of Moto X3M, with haunted tracks, explosive crashes and creepy traps.', [arrows]),
    gd('snow-rider', '3b79a8537ebc414fb4f9672a9b8c68c8', 'Snow Rider 3D', ['racing', 'winter'], '#4aa3df', 'Ride a sled down an endless snowy hill, dodge trees and snowmen and see how far you get. Collect gifts to buy new sleds.', [k('←') + k('→') + ' or ' + k('A') + k('D') + ' steer', k('↑') + ' or ' + k('W') + ' jump']),
    gd('eggy-car', '59a98bf799ef499d9d7b9285bccaa196', 'Eggy Car', ['racing', 'casual'], '#f2b632', 'Drive over the hills with an egg balanced on your roof. One rule: do not drop the egg.', [k('A') + k('D') + ' or ' + k('←') + k('→') + ' drive']),
    gd('drift-nitro', '449f1c44b02e4e9a8e1f1ab48e7af71f', 'Drift n Nitro', ['racing'], '#e83f6f', 'Drift through corners to fill your nitro, then fire rockets and mines at your rivals. 30 career races, 18 cars and a 2 player mode.', ['Player 1: ' + k('W A S D') + ' drive, ' + k('Shift') + ' nitro, ' + k('E') + ' power-up', 'Player 2: arrow keys, ' + k('K') + ' nitro, ' + k('J') + ' power-up']),
    gd('hyper-cars', '93407da92fe043e7b4b70fcc919ed8a4', 'Hyper Cars Stunt Racing', ['racing'], '#2f6fe0', 'An open world city to tear around in: missions, huge jumps at the airport and a 2 player mode.', ['Player 1: ' + k('W A S D') + ' drive, ' + k('Shift') + ' nitro, ' + k('Space') + ' handbrake', 'Player 2: arrow keys, ' + k('K') + ' nitro, ' + k('J') + ' handbrake']),
    gd('tiny-drifterz', '84c2cc4d30de48cea65045219680bf8b', 'Tiny Drifterz', ['racing', 'casual'], '#f07a3a', 'A one-tap drifting game. Switch direction at the right moment to stay on the endless winding road.', [k('Space') + ' or tap to switch drift direction']),
    gd('kart-chaos', 'ce3d04e9ccda4b5e902184434aa7866b', 'Kart Chaos', ['racing'], '#ff4f8b', 'A chaotic 3D kart racer: drift through colourful tracks, grab items and race Grand Prix cups and time trials.', [k('W') + k('S') + ' drive and brake, ' + k('A') + k('D') + ' steer', 'Hold ' + k('Space') + ' while turning to drift', k('E') + ' use item']),
    // sports
    gd('basket-random', 'bf1268dccb5d43e7970bb3edaa54afc8', 'Basket Random', ['sports', 'casual'], '#f08a24', 'Silly one-button basketball where the court, the players and the ball keep changing. First to 5 wins. Play the computer or a friend.', ['Player 1: ' + k('W'), 'Player 2: ' + k('↑')]),
    gd('soccer-random', '308d826f20034d7b972f25258c8d0a44', 'Soccer Random', ['sports', 'casual'], '#3cae4a', 'One-button football on ice, sand and grass with wobbly ragdoll players. First to 5 goals wins.', ['Player 1: ' + k('W'), 'Player 2: ' + k('↑')]),
    gd('volley-random', 'b6f03bdc505e4d78a17379a5a83e206b', 'Volley Random', ['sports', 'casual'], '#e6c23a', 'Ragdoll volleyball where the court, ball and players change every point.', ['Player 1: ' + k('W'), 'Player 2: ' + k('↑')]),
    gd('boxing-random', 'e8c02771085e4c8b9de3deda5e087e0e', 'Boxing Random', ['sports', 'casual'], '#d93b3b', 'One-button boxing with long arms, icy rings and rocket punches. Land 5 hits to the head to win.', ['Player 1: ' + k('W'), 'Player 2: ' + k('↑')]),
    gd('basketball-stars', '516d6908fbc848bdb89e65a58a43a7dc', 'Basketball Stars', ['sports'], '#e8702a', 'Pick a team and play a basketball tournament: dunks, 3-pointers, blocks and a super shot. Play alone or with a friend.', [k('W A S D') + ' move, ' + k('X') + ' shoot or steal, ' + k('S') + ' block', 'Tap left or right twice to dash, ' + k('Z') + ' super shot']),
    gd('pool-8ball', '4dbe01623bbb48f298f0375934a27a82', '8 Ball Pool With Friends', ['sports', 'board'], '#1f8a4c', 'Online 8 ball pool against real players. Pot your spots or stripes, then sink the 8.', ['Drag to aim and set power, release to shoot']),
    // action
    gd('rooftop-snipers', 'c3a70ae98547407a92ebedca8b79fdfa', 'Rooftop Snipers', ['action'], '#c94b4b', 'A chaotic two-button duel on the rooftops. Shoot your opponent off the map, against a friend or the computer.', ['Player 1: ' + k('W') + ' jump, ' + k('E') + ' shoot', 'Player 2: ' + k('I') + ' jump, ' + k('O') + ' shoot']),
    gd('bowmasters', 'f1f71329bb6e4fbb97bfdc0ad14edafe', 'Bowmasters', ['action'], '#a35a2b', 'Physics archery duels with crazy characters and weapons. Judge the angle and power to hit your enemy first.', ['Click and drag to aim, release to shoot']),
    gd('gunbox', '863b2970415845d1b91d59d317d63d3c', 'Gunbox.io', ['action'], '#5c8a3a', 'An online 2D sandbox shooter: dig, build bases, craft guns, fight players and bosses, and drive cars and helicopters.', [k('A') + k('D') + ' move, ' + k('W') + ' jump', 'Mouse to aim, click to shoot, dig or build', k('F') + ' interact, ' + k('I') + ' backpack']),
    gd('paperio2', '5f0b3c36e5204917a1d23e8685a7015e', 'Paper.io 2', ['action', 'casual'], '#4a7de8', 'Grab territory from other players online. Leave your colour to draw a new area, but anyone who hits your tail knocks you out.', ['Mouse, arrow keys or ' + k('W A S D') + ' to move']),
    gd('mine-shooter-2', '5099aab1d15a41398208534dd27a6bd4', 'Mine Shooter 2', ['action'], '#5a9c3a', 'A blocky first person shooter against waves of mobs, with a boss every 10 levels, 7 guns and 24 skins.', [k('W A S D') + ' move, mouse to look and shoot', k('R') + ' reload, ' + k('G') + ' grenade, ' + k('1') + '-' + k('7') + ' weapons']),
    gd('murder-sheriff', 'ae61bf1a3a834b238384329766580768', 'Murderers vs Sheriffs', ['action'], '#8b2f3a', 'Fast 1v1 up to 4v4 duels as a murderer or a sheriff, each with their own abilities. Win to unlock skins.', ['Follow the controls shown in the game']),
    gd('stick-arsenal', 'dfc2145afc8248c38c321e074fb6d3d4', 'Stick Arsenal', ['action'], '#4f5d73', 'Turn-based stickman duels with ragdoll physics: bows, axes, rockets and boomerangs. 40 campaign stages and a 2 player duel.', ['Drag back and release to shoot', 'Click a weapon card to switch']),
    gd('commando-force-2', '7d0574417a0d4c158b4d6e381f1c4a3e', 'Commando Force 2', ['action'], '#6b7a3a', 'A fast first person shooter. Unlock new weapons and take over the maps.', [k('W A S D') + ' move, mouse to aim and shoot', k('R') + ' reload, ' + k('Space') + ' jump, ' + k('C') + ' crouch']),
    // skill and platform
    gd('fbwg-forest', 'a55c9cc9c21e4fc683c8c6857f3d0c75', 'Fireboy and Watergirl: Forest Temple', ['arcade', 'puzzle'], '#c0392b', 'The original Fireboy and Watergirl by Oslo Albet. Guide both through the temple, alone or with a friend. Fireboy cannot touch water and Watergirl cannot touch fire.', ['Fireboy: arrow keys', 'Watergirl: ' + k('W A D')]),
    gd('fbwg-crystal', '3790681b69584409b7f681a8e400102d', 'Fireboy and Watergirl: Crystal Temple', ['arcade', 'puzzle'], '#2e86c1', 'Fireboy and Watergirl teleport through the Crystal Temple. Watch the colours of the teleporters.', ['Fireboy: arrow keys', 'Watergirl: ' + k('W A D')]),
    gd('fbwg-friends', 'd4a3629101574bc39bd8f9d1888ca58e', 'Fireboy and Watergirl 7', ['arcade', 'puzzle'], '#8e44ad', '36 new levels, now with three friends who help solve the puzzles. Play alone or together.', ['Fireboy: arrow keys', 'Watergirl: ' + k('W A D'), 'Friends: ' + k('G Y J')]),
    gd('vex10', '57820e917cff42488d174341b8866760', 'Vex 10', ['arcade'], '#2c3e50', 'Stickman platforming through deadly traps: upside-down gravity, rotating platforms, invisible traps and a challenge mode.', ['Arrow keys or ' + k('W A S D') + ' run, jump and crouch']),
    gd('vex-x3m-3', 'ce1b2e5eabe44debb11bf77cd04c0f85', 'Vex X3M 3', ['arcade', 'racing'], '#e67e22', 'Vex on a bike: race over traps, sand and electricity, and unlock new bikes.', [k('W') + ' gas, ' + k('S') + ' brake', k('A') + k('D') + ' lean']),
    gd('bob-robber-2', '34d6aae0257d4e4c8068cbdfc11a8758', 'Bob the Robber 2', ['arcade', 'puzzle'], '#34495e', 'Sneak into buildings, dodge cameras, pick locks and take out guards. And watch out for zombies.', ['Arrow keys to move', 'Follow the hints in the game']),
    gd('geometry-vibes', 'b3507beea8bc46638a6d5e7c768a8202', 'Geometry Vibes', ['arcade'], '#9b59b6', 'Fly a little arrow through neon levels full of spikes. One touch and you start over.', ['Hold click, ' + k('Space') + ' or ' + k('↑') + ' to go up']),
    gd('backflip-dive', 'a9d7229d3be14c0284d5281d125f27f3', 'Backflip Dive 3D', ['arcade', 'sports'], '#1abc9c', 'Jump from crazy heights and flip into the water. Time it right to land the dive.', ['Hold the mouse to flip, let go to straighten out']),
    gd('schoolboy-runaway', '75a3a423df984e27a3fbf1deb13b8e5c', 'Schoolboy Runaway', ['puzzle'], '#d35400', 'A schoolboy is locked in a strange room. Search for clues and solve puzzles to escape.', ['Click things to look at and use them']),
    gd('flip-duel', 'd48120b598174ba48e3d35e2733fa575', 'Flip Duel', ['arcade', 'sports'], '#16a085', 'Parkour flips with ragdoll crashes. Play the adventure, a 2 player flip duel or freestyle.', ['Player 1: ' + k('W A S D'), 'Player 2: arrow keys']),
    // puzzle
    gd('block-blast', '3a364ed8d075418abb7849e1d63b6015', 'Block Blast', ['puzzle', 'casual'], '#3b5bdb', 'Drop block shapes on the board and fill rows and columns to clear them. Keep going as long as you can.', ['Drag the blocks onto the board']),
    gd('hexa-stack', 'ac3276e1819644858f0c8693c219064c', 'Hexa Stack', ['puzzle', 'casual'], '#f06595', 'Stack hexagon tiles by colour. Ten of the same merge and clear, which can set off chain reactions.', ['Drag tiles onto the board']),
    gd('traffic-jam-3d', '337302b23b5943d8bcfc501d81d50cdb', 'Traffic Jam 3D', ['racing'], '#fab005', 'Race through busy traffic to make checkpoints in time and hit your score targets.', ['Arrow keys or ' + k('W A S D')]),
    gd('bubble-shooter', '79a7db22af5f420eb9d56e28fffca87b', 'Bubble Shooter HD', ['puzzle', 'casual'], '#4dabf7', 'The classic: aim and match three or more bubbles of the same colour to pop them, and clear the board.', ['Click to shoot']),
    gd('magic-tiles-3', '58deefb8f63943dcbc5093070b9b5777', 'Magic Tiles 3', ['casual'], '#212529', 'Tap the black piano tiles to the beat of the song. Miss one and it is over.', ['Click or tap the black tiles']),
    gd('goose-rescue', 'b1bc616b37a64e3fb6fd379b46e4c0cf', 'Goose Rescue: Screw Sort', ['puzzle', 'casual'], '#e8a33d', 'Unscrew the wooden pieces to free the goose. Screws of the same colour merge, so plan your moves.', ['Click the screws']),
    gd('snow-fever', '3bdd7633adcf4dc6be9f3a78e77e5005', 'Snow Fever', ['puzzle', 'winter'], '#5fa8e8', 'A winter puzzle with snowballs and arrows. Send each snowball off the board in the right order before they block each other.', ['Click a snowball to send it the way its arrow points']),
    gd('santa-pins', 'd335f05ddfdc4de4ab9af4dc1c9c3c33', 'Santa Pins', ['puzzle', 'winter'], '#d63031', 'Pull the pins in the right order to get the presents to Santa, and keep him away from the lava.', ['Click a pin to pull it out']),
    gd('boba-tea-merge', '314a414854344a6594695d6028792c2e', 'Boba Tea Merge', ['puzzle', 'casual'], '#c8a27a', 'Drop boba into the cup: two of the same merge into a bigger one. 140 levels across seven chapters.', ['Drag to aim, let go to drop'])
  );
  // license file shipped inside each port's folder
  const LICENSE_FILE = { hexgl: 'LICENSE', hextris: 'LICENSE.md', tower: 'LICENSE', clumsy: 'LICENSE.md', racer: 'LICENSE', astray: 'License.md', darkroom: 'LICENSE.md', billiards: 'LICENSE', q1k3: 'LICENSE.md', g2048: 'LICENSE.txt' };
  GAMES.forEach((g, i) => {
    if (g.credit && !g.credit.file) g.credit.file = LICENSE_FILE[g.id] || 'LICENSE';
    g.order = i;
    if (!g.thumb) g.thumb = 'thumbs/' + g.id + '.jpg';
    if (!g.wide) g.wide = g.embed ? g.thumb : 'thumbs/' + g.id + '-wide.jpg'; // big, without the title on it
    if (g.mp && !g.cats.includes('multiplayer')) g.cats.unshift('multiplayer');
  });
  // PICKED: the games shown on the site, in this order. Every game is hidden until its id is added here,
  // e.g. const PICKED = ['billiards', 'q1k3', 'g2048'];  Hidden games keep their files and direct links.
  const PICKED = [
    'moto-x3m', 'basket-random', 'fbwg-forest', 'snow-rider', 'paperio2', 'rooftop-snipers', 'vex10', 'drift-nitro',
    'soccer-random', 'block-blast', 'eggy-car', 'bowmasters', 'fbwg-crystal', 'kart-chaos', 'geometry-vibes', 'volley-random',
    'moto-x3m-winter', 'mine-shooter-2', 'boxing-random', 'snow-fever', 'santa-pins', 'boba-tea-merge', 'hexa-stack',
    'basketball-stars', 'pool-8ball', 'gunbox', 'murder-sheriff', 'stick-arsenal', 'commando-force-2', 'fbwg-friends',
    'vex-x3m-3', 'bob-robber-2', 'backflip-dive', 'schoolboy-runaway', 'flip-duel', 'hyper-cars', 'tiny-drifterz',
    'moto-x3m-pool', 'moto-x3m-spooky', 'traffic-jam-3d', 'bubble-shooter', 'magic-tiles-3', 'goose-rescue',
    'g2048', 'hextris', 'tower', 'clumsy', 'racer',
  ];
  // the "hot" badge and the top row
  ['moto-x3m', 'basket-random', 'fbwg-forest', 'snow-rider', 'paperio2', 'rooftop-snipers', 'vex10', 'drift-nitro', 'soccer-random', 'block-blast']
    .forEach((id) => { const g = GAMES.find((x) => x.id === id); if (g) g.hot = true; });
  const LISTED = PICKED.map((id) => GAMES.find((g) => g.id === id)).filter(Boolean);

  // GameDistribution only runs its games on websites registered with them; anywhere else they show
  // "not available here". Ask their game API (the same one their loader asks) what this site may run,
  // remember the answer for 3 hours, and leave out the games that would be blocked.
  const GD_KEY = 'tax.gd', host = location.hostname.replace(/^www\./, '');
  const gdApi = (g) => 'https://game.api.gamedistribution.com/game/v4/get/' + g.gd + '/?domain=' + encodeURIComponent(host) + '&v=1&localTime=' + new Date().getHours();
  let gdBlocked = new Set();
  const hideBlocked = () => { for (let i = LISTED.length - 1; i >= 0; i--) if (LISTED[i].gd && gdBlocked.has(LISTED[i].id)) LISTED.splice(i, 1); };
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(GD_KEY)); } catch (e) { /* none */ }
  const fresh = !!(cached && cached.host === host && Array.isArray(cached.blocked) && Date.now() - cached.t < 3 * 3600e3);
  if (fresh) { gdBlocked = new Set(cached.blocked); hideBlocked(); }
  const gdGames = GAMES.filter((g) => g.gd);
  const ready = fresh || !gdGames.length || !host ? Promise.resolve(false) : (async () => {
    const ask = async (g) => {
      const r = await fetch(gdApi(g), { cache: 'no-store' }).then((x) => x.json());
      const d = (r && r.result && r.result.game) || r || {};
      return d.dmain === false || !!(d.bloc_gard && d.bloc_gard.enabled);
    };
    try {
      // one game first: when the whole site isn't registered, every game says so
      if (await ask(gdGames[0])) gdGames.forEach((g) => gdBlocked.add(g.id));
      else (await Promise.all(gdGames.map((g) => ask(g).catch(() => false)))).forEach((b, i) => b && gdBlocked.add(gdGames[i].id));
    } catch (e) { return false; } // couldn't ask: leave the list as it is
    try { localStorage.setItem(GD_KEY, JSON.stringify({ host, t: Date.now(), blocked: Array.from(gdBlocked) })); } catch (e) { /* private mode */ }
    hideBlocked();
    return gdBlocked.size > 0;
  })();
  window.TaxCatalog = { CATS, GAMES: LISTED, ALL: GAMES, get: (id) => GAMES.find((g) => g.id === id), ready, pending: !fresh && gdGames.length > 0, gdBlocked: (id) => gdBlocked.has(id) };
})();
