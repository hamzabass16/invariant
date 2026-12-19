import { readFile } from "node:fs/promises";

import { ImageResponse } from "next/og";

import { NOT_ADVICE, SHARE_SIZE, type ShareView } from "@/lib/wrapped";

/**
 * A Wrapped card as a 9:16 picture (Satori through next/og): the app's dark
 * ground and platinum type, Inter for words and Plex Mono for figures, one
 * figure large, one chart, the whole book under a return card and "Not
 * investment advice" at the foot. Flexbox alone, since Satori draws no grid.
 */
const INK = { bg: "#0a0a0b", hairline: "#1f1f23", text: "#ededee", second: "#a1a1a8", third: "#8a8a92", up: "#2f6fc4", down: "#c0473a", viz: "#2f8488" };
const CAT: Record<string, string> = { "var(--cat-1)": "#6f9bd8", "var(--cat-2)": "#b48ce0", "var(--cat-3)": "#d9a54c", "var(--cat-4)": "#5fb39a", "var(--cat-5)": "#e07b9a", "var(--cat-6)": "#8fd0d3", "var(--viz)": "#2f8488", "var(--viz-2)": "#c9a96a" };

const toneInk = (t: ShareView["tone"]) => (t === "up" ? INK.up : t === "down" ? INK.down : INK.text);

let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 400 | 500 | 600; style: "normal" }[]> | null = null;

/** The faces from public/fonts, read once per process; nothing is fetched. */
function shareFonts() {
  const dir = `${process.cwd()}/public/fonts`;
  const face = async (file: string) => {
    const b = await readFile(`${dir}/${file}`);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  fonts ??= Promise.all([
    face("Inter-400.ttf").then((data) => ({ name: "Inter", data, weight: 400 as const, style: "normal" as const })),
    face("Inter-600.ttf").then((data) => ({ name: "Inter", data, weight: 600 as const, style: "normal" as const })),
    face("ibm-plex-mono-500.ttf").then((data) => ({ name: "Plex Mono", data, weight: 500 as const, style: "normal" as const })),
  ]);
  return fonts;
}

function Bars({ bars }: { bars: ShareView["bars"] }) {
  const shown = bars.slice(0, 12);
  const max = Math.max(...shown.map((b) => Math.abs(b.value)), 0.01);
  const twoSided = shown.some((b) => b.value < 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 56 }}>
      {shown.map((b) => {
        const share = (Math.abs(b.value) / max) * (twoSided ? 50 : 100);
        const left = twoSided ? (b.value < 0 ? 50 - share : 50) : 0;
        return (
          <div key={b.label} style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ display: "flex", width: 260, fontSize: 34, color: INK.second, overflow: "hidden" }}>{b.label}</div>
            <div style={{ display: "flex", position: "relative", flexGrow: 1, height: 20 }}>
              {twoSided ? <div style={{ position: "absolute", top: 0, bottom: 0, left: "50%", width: 2, background: INK.hairline }} /> : null}
              <div style={{ position: "absolute", top: 0, bottom: 0, left: `${left}%`, width: `${Math.max(share, 0.5)}%`, background: b.value < 0 ? INK.down : INK.viz }} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", width: 170, fontFamily: "Plex Mono", fontSize: 32, color: INK.text }}>
              {`${b.value > 0 && twoSided ? "+" : b.value < 0 ? "−" : ""}${Math.abs(b.value).toFixed(1)}%`}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Picture({ v }: { v: ShareView }) {
  const wordsFigure = !!v.figure && !/\d/.test(v.figure);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: INK.bg, color: INK.text, fontFamily: "Inter", padding: "110px 96px 96px", borderLeft: v.hue ? `16px solid ${CAT[v.hue] ?? INK.text}` : "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Plex Mono", fontSize: 30, color: INK.third, letterSpacing: 2 }}>
        <span>INVARIANT WRAPPED</span>
        <span>{String(v.year)}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flexGrow: 1 }}>
        <div style={{ display: "flex", fontSize: 34, color: INK.second, letterSpacing: 4, textTransform: "uppercase" }}>{v.kicker}</div>
        {v.figure ? <div style={{ display: "flex", marginTop: 28, fontFamily: wordsFigure ? "Inter" : "Plex Mono", fontWeight: wordsFigure ? 600 : 500, fontSize: wordsFigure ? 104 : 190, lineHeight: 1.05, color: toneInk(v.tone) }}>{v.figure}</div> : null}
        {v.line ? <div style={{ display: "flex", marginTop: 44, fontSize: 54, lineHeight: 1.3 }}>{v.line}</div> : null}
        {v.bars.length ? <Bars bars={v.bars} /> : null}
        {v.amount ? <div style={{ display: "flex", marginTop: 44, fontFamily: "Plex Mono", fontSize: 38, color: INK.text }}>{v.amount}</div> : null}
        {v.detail ? <div style={{ display: "flex", marginTop: 40, fontSize: 36, lineHeight: 1.4, color: INK.second }}>{v.detail}</div> : null}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18, borderTop: `2px solid ${INK.hairline}`, paddingTop: 36 }}>
        {v.whole ? <div style={{ display: "flex", fontFamily: "Plex Mono", fontSize: 28, lineHeight: 1.4, color: INK.second }}>{v.whole}</div> : null}
        <div style={{ display: "flex", fontSize: 28, color: INK.third }}>{`Time-weighted, deposits and withdrawals taken out. ${NOT_ADVICE}`}</div>
      </div>
    </div>
  );
}

/** The picture as a PNG response; `download` names the file the browser keeps. */
export async function shareImageResponse(v: ShareView, opts: { download: string | null; cache: string }): Promise<Response> {
  const headers: Record<string, string> = { "cache-control": opts.cache, "x-robots-tag": "noindex" };
  if (opts.download) headers["content-disposition"] = `inline; filename="${opts.download}"`;
  return new ImageResponse(<Picture v={v} />, { ...SHARE_SIZE, fonts: await shareFonts(), headers });
}
