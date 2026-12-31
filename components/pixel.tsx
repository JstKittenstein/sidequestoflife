const colors: Record<string, string> = { k: "#2b1d2e", o: "#e8945a", c: "#ffe0bd", p: "#ff7f9f", h: "#6c5ce7", r: "#b84a62", w: "#c98d58", y: "#ffd36b" };

function Sprite({ rows, size, className }: { rows: string[]; size: number | string; className: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden>
      {rows.flatMap((row, y) => [...row].map((c, x) => colors[c] && <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={colors[c]} />))}
    </svg>
  );
}

// Kucing pakai headphone
export const PixelCat = ({ size }: { size: number }) => <Sprite className="px" size={size} rows={[
  "................",
  "..kk........kk..",
  "..kok.hhhh.kok..",
  "..koohhhhhhook..",
  "..hhoooooooohh..",
  ".hhhoooooooohhh.",
  ".hhhokooookohhh.",
  ".hhhokooookohhh.",
  "..kopccppccpok..",
  "...kocckkccok...",
  "....kkkkkkkk....",
  "...kooccccook...",
  "...kooccccookkk.",
  "...kocoooocokok.",
  "...kkkkkkkkkkk..",
  "................",
]} />;

export const PixelHouse = () => <Sprite className="px" size="100%" rows={[
  ".........kk.........",
  "........krrk........",
  "......kkrrrrkk......",
  "....kkrrrrrrrrkk....",
  "..kkrrrrrrrrrrrrkk..",
  "kkrrrrrrrrrrrrrrrrkk",
  "kkkkkkkkkkkkkkkkkkkk",
  "..kwwwwwwyywwwwwwk..",
  "..kwwwwkkkkkkwwwwk..",
  "..kyywkkkkkkkkwwwk..",
  "..kyykkkkkkkkkkwwk..",
  "..kwwkkkkkkkkkkwwk..",
  "..kwwkkkkkkkkkkwwk..",
  "..kwwkkkkkkkkkkwwk..",
  "..kwwkppppppppkwwk..",
  "..kkkkkkkkkkkkkkkk..",
]} />;
