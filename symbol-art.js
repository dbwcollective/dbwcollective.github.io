// Draws a home-made symbol onto a canvas. The same drawing is used for the
// screen, the small preview and the saved picture, so they always match.
//
// Everything is measured in shares of the canvas, from 0 to 1, so it comes out
// the same at any size.

export const INKS = [
  { label: 'White', value: '#ffffff' },
  { label: 'Black', value: '#111114' },
  { label: 'Red', value: '#ec1c27' },
  { label: 'Yellow', value: '#ffc61a' },
  { label: 'Green', value: '#22b35e' },
  { label: 'Blue', value: '#2483f0' },
  { label: 'Purple', value: '#9250e6' },
  { label: 'Pink', value: '#f25ba6' },
];

export const PENS = [
  { label: 'Thin pen', value: 0.035, dot: 6 },
  { label: 'Medium pen', value: 0.07, dot: 12 },
  { label: 'Thick pen', value: 0.13, dot: 20 },
];

export const MAX_LETTERS = 3;
export const MAX_ZOOM = 4;

// The first few characters as people see them: a flag or a family emoji is one.
export function firstLetters(text, count = MAX_LETTERS) {
  const clean = text.replace(/\s+/g, '');
  if (typeof Intl === 'undefined' || !Intl.Segmenter) return [...clean].slice(0, count).join('');
  return [...new Intl.Segmenter().segment(clean)].slice(0, count).map(({ segment }) => segment).join('');
}

// How far a photo can be moved before its edge would show.
export function photoRoom(width, height, zoom) {
  const cover = Math.max(1 / width, 1 / height) * zoom;
  return { x: Math.max(0, (width * cover - 1) / 2), y: Math.max(0, (height * cover - 1) / 2) };
}

export const clamp = (value, limit) => Math.min(limit, Math.max(-limit, value));

function drawStrokes(paint, size, strokes) {
  paint.lineCap = 'round';
  paint.lineJoin = 'round';
  for (const { ink, pen, points } of strokes) {
    paint.strokeStyle = ink;
    paint.fillStyle = ink;
    paint.lineWidth = pen * size;
    const at = points.map(([x, y]) => [x * size, y * size]);
    if (at.length < 3) {
      const [x, y] = at[at.length - 1];
      paint.beginPath();
      paint.moveTo(...at[0]);
      paint.lineTo(x + 0.01, y); // A tap leaves a dot.
      paint.stroke();
      continue;
    }
    paint.beginPath();
    paint.moveTo(...at[0]);
    // Curves through the middle of each step, so a quick line is not jagged.
    for (let i = 1; i < at.length - 1; i += 1) {
      paint.quadraticCurveTo(...at[i], (at[i][0] + at[i + 1][0]) / 2, (at[i][1] + at[i + 1][1]) / 2);
    }
    paint.lineTo(...at[at.length - 1]);
    paint.stroke();
  }
}

function drawLetters(paint, size, { letters, ink }) {
  if (!letters) return;
  const font = (height) => `800 ${height}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
  paint.font = font(100);
  const { width } = paint.measureText(letters);
  const height = Math.min(0.62 * size, ((0.74 * size) / Math.max(width, 1)) * 100);
  paint.font = font(height);
  paint.fillStyle = ink;
  paint.textAlign = 'center';
  paint.textBaseline = 'alphabetic';
  // Centered on the letters themselves, not on the space a line of text takes.
  const box = paint.measureText(letters);
  const up = box.actualBoundingBoxAscent || height * 0.7;
  const down = box.actualBoundingBoxDescent || 0;
  paint.fillText(letters, size / 2, size / 2 + (up - down) / 2);
}

function drawPhoto(paint, size, { photo, zoom, x, y }) {
  if (!photo) return;
  const width = photo.naturalWidth;
  const height = photo.naturalHeight;
  const scale = Math.max(size / width, size / height) * zoom;
  const room = photoRoom(width, height, zoom);
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(
    photo,
    size / 2 - (width * scale) / 2 + clamp(x, room.x) * size,
    size / 2 - (height * scale) / 2 + clamp(y, room.y) * size,
    width * scale,
    height * scale
  );
}

// art: { kind, paper, strokes, letters, ink, photo, zoom, x, y }
export function drawArt(canvas, art) {
  const size = canvas.width;
  const paint = canvas.getContext('2d');
  paint.fillStyle = art.paper;
  paint.fillRect(0, 0, size, size);
  if (art.kind === 'draw') drawStrokes(paint, size, art.strokes);
  if (art.kind === 'letters') drawLetters(paint, size, art);
  if (art.kind === 'photo') drawPhoto(paint, size, art);
}

export const hasArt = (art) =>
  (art.kind === 'draw' && art.strokes.length > 0) ||
  (art.kind === 'letters' && art.letters !== '') ||
  (art.kind === 'photo' && Boolean(art.photo));

const SAVED = 384; // Sharp at every size the app shows it.

export function artToFile(art) {
  const canvas = document.createElement('canvas');
  canvas.width = SAVED;
  canvas.height = SAVED;
  drawArt(canvas, art);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made.'))), 'image/png');
  });
}
