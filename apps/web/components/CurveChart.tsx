import { toShape, type Contour } from "@tone-trainer/scoring";

const WIDTH = 560;
const HEIGHT = 240;
const LEFT = 64;
const PAD = 12;
// Room above and below the usual range, for a voice that goes outside it.
const TOP = 1.25;
const BOTTOM = -0.25;

const y = (pos: number) =>
  PAD + ((TOP - Math.max(BOTTOM, Math.min(TOP, pos))) / (TOP - BOTTOM)) * (HEIGHT - 2 * PAD);

function path(contour: Contour): string {
  const shape = toShape(contour);
  return shape
    .map((pos, i) => {
      const x = LEFT + (i / (shape.length - 1)) * (WIDTH - LEFT - PAD);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y(pos).toFixed(1)}`;
    })
    .join("");
}

const GRID = [
  { pos: 1, label: "High" },
  { pos: 0.5, label: "Middle" },
  { pos: 0, label: "Low" },
];

/** Heights are positions in the speaker's range. Only time is stretched to fit. */
export function CurveChart({ reference, attempt }: { reference: Contour; attempt: Contour | null }) {
  const hasAttempt = attempt !== null && attempt.length > 1;
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={hasAttempt ? "Your pitch over the textbook tone shape" : "Textbook tone shape"}
      >
        {GRID.map(({ pos, label }) => (
          <g key={label}>
            <line className="grid" x1={LEFT} x2={WIDTH - PAD} y1={y(pos)} y2={y(pos)} />
            <text x={LEFT - 10} y={y(pos)} textAnchor="end" dominantBaseline="middle">
              {label}
            </text>
          </g>
        ))}
        <path className="reference" d={path(reference)} />
        {hasAttempt && <path className="attempt" d={path(attempt)} />}
      </svg>
      <figcaption>
        <span className="key reference">Textbook shape, not a native recording</span>
        {hasAttempt && <span className="key attempt">You</span>}
      </figcaption>
    </figure>
  );
}
