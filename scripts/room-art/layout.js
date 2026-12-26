// Where everything goes, in design pixels. A wall thing's point is its middle; a floor thing's point is where it stands.
// [x, y, size, turn, on the wall, model, ...what to pass it]
export const FRAME = { tall: { W: 800, H: 1280, PW: 960, PH: 1780 }, wide: { W: 1280, H: 800, PW: 1780, PH: 960 } };
export const THEMES = {
  rosy: { name: 'Rosy', wall: '#ffd3e2', wall2: '#ffc6d9', motif: '#ffeaf2', pattern: 'hearts', trim: '#fffafc', trim2: '#fff0f5', floor: 'wood', boards: ['#e8b483', '#e3ab78', '#edbd8f', '#dfa571'], rug: ['#ff8fb8', '#ffffff', '#ffc4da', '#fff4f8'], rugStar: '#ff9dc2' },
  sky: { name: 'Sky', wall: '#bfe5fb', wall2: '#b0dcf7', motif: '#ffffff', pattern: 'clouds', trim: '#ffffff', trim2: '#eef8ff', floor: 'wood', boards: ['#efd3ac', '#ead0a6', '#f3dab6', '#e6c799'], rug: ['#5fbdf0', '#ffffff', '#ffe27a', '#fffbe6'], rugStar: '#ffc93f' },
  lilac: { name: 'Lilac', wall: '#dccbfa', wall2: '#d2bdf7', motif: '#f3ebff', pattern: 'stars', trim: '#fffdff', trim2: '#f5efff', floor: 'wood', boards: ['#d9a478', '#d39c6e', '#dfad83', '#cc9565'], rug: ['#a57df0', '#ffffff', '#d8c3fb', '#f8f3ff'], rugStar: '#b592f5' },
  mint: { name: 'Mint', wall: '#c2efdc', wall2: '#b3e8d1', motif: '#eafbf3', pattern: 'dots', trim: '#ffffff', trim2: '#effbf5', floor: 'checks', boards: ['#ffd9e5', '#fff7fa'], rug: ['#4fcba0', '#ffffff', '#b5ecd6', '#f2fcf8'], rugStar: '#7edcbc' },
  sunny: { name: 'Sunny', wall: '#ffe9ad', wall2: '#ffe29a', motif: '#fff8de', pattern: 'stripes', trim: '#ffffff', trim2: '#fffaf0', floor: 'wood', boards: ['#e2a878', '#dc9f6c', '#e8b288', '#d69762'], rug: ['#ff9c5a', '#ffffff', '#ffd0a8', '#fff6ee'], rugStar: '#ffb27c' },
};
export const LAYOUTS = {
  tall: {
    pitch: 30, seam: 610, panel: 1.5, rug: [436, 1070, 2.15], flags: 4.2, flagY: 88,
    things: {
      curtains: [142, 262, 0.86, 0, true], window: [142, 262, 0.86, 0, true, 'windowFrame'], cat: [176, 350, 0.62, 0, true],
      shelf: [416, 222, 0.88, 0, true], calendar: [632, 200, 0.86, 0, true], clipboard: [742, 214, 0.84, 0, true],
      swapboard: [346, 398, 0.84, 0, true], tv: [502, 396, 0.72, 0, true],
      bookcase: [92, 632, 0.757, 0.12], lamp: [206, 636, 0.704, 0], armchair: [330, 694, 0.704, 0.1], vanity: [486, 642, 0.66, 0], wardrobe: [690, 642, 0.774, -0.06],
      desk: [108, 858, 0.81, 0.1], slime: [282, 850, 0.792, 0], blocks: [450, 846, 0.757, -0.25], chameleon: [612, 848, 0.774, 0], diary: [738, 850, 0.669, -0.05],
      easel: [690, 1050, 0.827, -0.12], letters: [98, 1030, 0.686, 0.1], typer: [286, 1036, 0.7, 0.1], study: [566, 986, 0.56, -0.05],
      toybox: [120, 1226, 0.792, 0.12], pup: [296, 1240, 0.704, 0.1], floofers: [424, 1108, 0.928, 0], notebook: [548, 1226, 0.686, -0.08], chest: [708, 1226, 0.739, -0.18],
    },
  },
  wide: {
    pitch: 30, seam: 400, panel: 1.3, rug: [640, 640, 2.2], flags: 4.4, flagY: 56,
    things: {
      curtains: [140, 206, 0.74, 0, true], window: [140, 206, 0.74, 0, true, 'windowFrame'], cat: [170, 282, 0.54, 0, true],
      shelf: [728, 172, 0.84, 0, true], calendar: [926, 140, 0.8, 0, true], clipboard: [1016, 148, 0.76, 0, true],
      swapboard: [534, 142, 0.84, 0, true], tv: [936, 270, 0.64, 0, true],
      bookcase: [372, 420, 0.739, 0.06], lamp: [262, 432, 0.669, 0], vanity: [534, 424, 0.686, 0], armchair: [794, 466, 0.669, -0.1], wardrobe: [1176, 420, 0.774, -0.08], easel: [932, 486, 0.722, -0.05],
      desk: [116, 574, 0.792, 0.1], slime: [300, 572, 0.739, 0], blocks: [1000, 604, 0.739, -0.2], chameleon: [1170, 584, 0.757, 0],
      letters: [316, 716, 0.686, 0.1], typer: [468, 590, 0.66, 0.06], study: [858, 584, 0.55, 0], toybox: [112, 742, 0.81, 0.12], pup: [478, 738, 0.739, 0.05], floofers: [640, 668, 0.928, 0], notebook: [806, 722, 0.704, -0.08], diary: [946, 740, 0.686, -0.05], chest: [1150, 742, 0.792, -0.15],
    },
  },
};
