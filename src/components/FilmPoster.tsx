import { useState } from 'react';
import type { Movie, PosterMotif } from '../types';
import { resolveAssetUrl } from '../utils/basePath';

interface FilmPosterProps {
  movie: Movie;
  size?: 'card' | 'detail';
  className?: string;
}

function renderMotifArt(
  motif: PosterMotif,
  accent: string,
  mid: string,
  deep: string,
  seed: number
) {
  const shiftX = ((seed % 7) - 3) * 2.5;
  const shiftY = (((seed >> 3) % 5) - 2) * 2;
  const angle = ((seed % 5) - 2) * 4;

  switch (motif) {
    case 'monolith':
      return (
        <g>
          <circle cx={150 + shiftX} cy={132} r={54} fill="none" stroke={accent} strokeWidth="0.9" opacity="0.65" />
          <circle cx={150 + shiftX} cy={132} r={46} fill={mid} opacity="0.55" />
          <path d={`M ${106 + shiftX} 132 A 46 46 0 0 1 ${194 + shiftX} 132`} fill="none" stroke={accent} strokeWidth="1.4" opacity="0.9" />
          <rect x="128" y="128" width="44" height="176" fill={deep} stroke={accent} strokeWidth="1.1" />
          <line x1="171" y1="128" x2="171" y2="304" stroke={accent} strokeWidth="1.8" opacity="0.95" />
          <line x1="28" y1="304" x2="272" y2="304" stroke={accent} strokeWidth="0.6" opacity="0.45" />
        </g>
      );
    case 'accretion':
      return (
        <g transform={`rotate(${angle}, 150, 190)`}>
          <ellipse cx="150" cy="190" rx="112" ry="26" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.9" />
          <ellipse cx="150" cy="190" rx="90" ry="18" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.55" />
          <circle cx="150" cy="190" r="46" fill={deep} stroke={accent} strokeWidth="1.5" />
          <path d="M 104 190 A 46 46 0 0 1 196 190" fill="none" stroke={accent} strokeWidth="2.2" opacity="0.9" />
          <line x1="24" y1="190" x2="276" y2="190" stroke={accent} strokeWidth="0.5" opacity="0.45" />
        </g>
      );
    case 'labyrinth':
      return (
        <g fill="none" stroke={accent} strokeLinecap="square">
          <rect x="46" y="88" width="208" height="208" strokeWidth="0.9" opacity="0.45" />
          <rect x="66" y="108" width="168" height="168" strokeWidth="0.9" opacity="0.6" />
          <rect x="86" y="128" width="128" height="128" strokeWidth="1.1" opacity="0.75" />
          <rect x="106" y="148" width="88" height="88" strokeWidth="1.2" opacity="0.88" />
          <rect x="126" y="168" width="48" height="48" strokeWidth="1.4" opacity="0.95" />
          <line x1="150" y1="88" x2="150" y2="148" stroke={deep} strokeWidth="6" />
          <line x1="150" y1="236" x2="150" y2="296" stroke={deep} strokeWidth="6" />
          <circle cx="150" cy="192" r="6" fill={accent} stroke="none" />
        </g>
      );
    case 'staircase':
      return (
        <g>
          {Array.from({ length: 9 }).map((_, idx) => {
            const x = 42 + idx * 24;
            const y = 286 - idx * 22;
            return (
              <g key={idx}>
                <rect x={x} y={y} width={258 - x} height="22" fill={idx % 2 === 0 ? mid : deep} opacity={0.45 + idx * 0.05} />
                <line x1={x} y1={y} x2="258" y2={y} stroke={accent} strokeWidth="0.85" opacity="0.75" />
              </g>
            );
          })}
          <rect x="192" y="76" width="42" height="68" fill={accent} opacity="0.22" stroke={accent} strokeWidth="1" />
        </g>
      );
    case 'lighthouse':
      return (
        <g>
          <polygon points="150,122 282,66 282,164" fill={accent} opacity="0.16" />
          <polygon points="150,122 18,92 18,154" fill={accent} opacity="0.12" />
          <polygon points="136,136 164,136 178,306 122,306" fill={deep} stroke={accent} strokeWidth="1.1" />
          <rect x="138" y="110" width="24" height="26" fill={accent} opacity="0.88" />
          <polygon points="134,110 150,92 166,110" fill={mid} stroke={accent} strokeWidth="1" />
          <line x1="30" y1="306" x2="270" y2="306" stroke={accent} strokeWidth="0.8" opacity="0.6" />
        </g>
      );
    case 'eclipse':
      return (
        <g>
          <circle cx="150" cy={186 + shiftY} r="76" fill={accent} opacity="0.14" />
          <circle cx="150" cy={186 + shiftY} r="58" fill="none" stroke={accent} strokeWidth="1.8" opacity="0.92" />
          <circle cx={154 + shiftX * 0.5} cy={186 + shiftY} r="55" fill={deep} />
          <line x1="34" y1={186 + shiftY} x2="266" y2={186 + shiftY} stroke={accent} strokeWidth="0.5" opacity="0.4" />
        </g>
      );
    case 'crimson_corridor':
      return (
        <g>
          <polygon points="36,68 112,136 112,268 36,330" fill={mid} opacity="0.6" stroke={accent} strokeWidth="0.7" />
          <polygon points="264,68 188,136 188,268 264,330" fill={mid} opacity="0.45" stroke={accent} strokeWidth="0.7" />
          <rect x="112" y="136" width="76" height="132" fill={deep} stroke={accent} strokeWidth="1.1" />
          <rect x="132" y="156" width="36" height="112" fill={accent} opacity="0.22" />
          <line x1="150" y1="156" x2="150" y2="268" stroke={accent} strokeWidth="0.6" opacity="0.55" />
        </g>
      );
    case 'desert_horizon':
    case 'desert_dune':
      return (
        <g>
          <circle cx={150 + shiftX * 2} cy="134" r="34" fill={accent} opacity="0.85" />
          <path d="M 20 250 Q 98 206 168 238 T 280 228 L 280 330 L 20 330 Z" fill={mid} opacity="0.8" />
          <path d="M 20 278 Q 112 246 196 270 T 280 260 L 280 330 L 20 330 Z" fill={deep} opacity="0.92" />
          <path d="M 20 250 Q 98 206 168 238 T 280 228" fill="none" stroke={accent} strokeWidth="1" opacity="0.75" />
          <line x1="150" y1="242" x2="150" y2="264" stroke={accent} strokeWidth="2.2" />
        </g>
      );
    case 'totem':
      return (
        <g>
          <ellipse cx="150" cy="272" rx="74" ry="12" fill="none" stroke={accent} strokeWidth="0.8" opacity="0.5" />
          <ellipse cx="150" cy="272" rx="44" ry="7" fill="none" stroke={accent} strokeWidth="0.8" opacity="0.8" />
          <polygon points="150,270 116,192 184,192" fill={mid} stroke={accent} strokeWidth="1.2" />
          <polygon points="116,192 142,162 158,162 184,192" fill={deep} stroke={accent} strokeWidth="1.2" />
          <rect x="146" y="128" width="8" height="34" fill={accent} />
        </g>
      );
    case 'cathedral':
      return (
        <g>
          <path d="M 78 308 L 78 176 Q 78 96 150 76 Q 222 96 222 176 L 222 308 Z" fill={mid} opacity="0.45" stroke={accent} strokeWidth="1.2" />
          <path d="M 104 308 L 104 186 Q 104 128 150 112 Q 196 128 196 186 L 196 308 Z" fill={deep} stroke={accent} strokeWidth="0.9" />
          <circle cx="150" cy="166" r="24" fill="none" stroke={accent} strokeWidth="1.1" />
          <line x1="150" y1="142" x2="150" y2="190" stroke={accent} strokeWidth="0.8" />
          <line x1="126" y1="166" x2="174" y2="166" stroke={accent} strokeWidth="0.8" />
        </g>
      );
    case 'ocean_abyss':
      return (
        <g>
          <circle cx="150" cy="128" r="28" fill={accent} opacity="0.78" />
          {Array.from({ length: 8 }).map((_, idx) => {
            const y = 186 + idx * 17;
            const w = 180 - idx * 14;
            return (
              <line
                key={idx}
                x1={150 - w / 2}
                y1={y}
                x2={150 + w / 2}
                y2={y}
                stroke={accent}
                strokeWidth={idx === 0 ? '1.3' : '0.8'}
                opacity={0.85 - idx * 0.08}
              />
            );
          })}
        </g>
      );
    case 'metropolis':
      return (
        <g>
          <rect x="44" y="148" width="32" height="162" fill={mid} opacity="0.65" stroke={accent} strokeWidth="0.6" />
          <rect x="84" y="102" width="40" height="208" fill={deep} stroke={accent} strokeWidth="0.9" />
          <rect x="132" y="72" width="36" height="238" fill={mid} opacity="0.85" stroke={accent} strokeWidth="1.1" />
          <rect x="176" y="122" width="42" height="188" fill={deep} stroke={accent} strokeWidth="0.9" />
          <rect x="226" y="164" width="30" height="146" fill={mid} opacity="0.6" stroke={accent} strokeWidth="0.6" />
          <line x1="28" y1="310" x2="272" y2="310" stroke={accent} strokeWidth="1" />
          <line x1="150" y1="48" x2="150" y2="72" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'cinema_eye':
      return (
        <g>
          <path d="M 38 190 Q 150 104 262 190 Q 150 276 38 190 Z" fill={mid} opacity="0.5" stroke={accent} strokeWidth="1.2" />
          <circle cx="150" cy="190" r="44" fill={deep} stroke={accent} strokeWidth="1.3" />
          <circle cx="150" cy="190" r="22" fill="none" stroke={accent} strokeWidth="0.8" strokeDasharray="3 3" />
          <circle cx="150" cy="190" r="8" fill={accent} />
        </g>
      );
    case 'pendulum':
      return (
        <g>
          <line x1="150" y1="68" x2="150" y2="256" stroke={accent} strokeWidth="1.2" />
          <line x1="150" y1="68" x2="96" y2="238" stroke={accent} strokeWidth="0.6" opacity="0.45" />
          <line x1="150" y1="68" x2="204" y2="238" stroke={accent} strokeWidth="0.6" opacity="0.45" />
          <circle cx="150" cy="256" r="22" fill={deep} stroke={accent} strokeWidth="1.5" />
          <circle cx="150" cy="256" r="7" fill={accent} />
          <path d="M 76 238 A 140 140 0 0 0 224 238" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.55" />
        </g>
      );
    case 'alpine_facade':
      return (
        <g>
          <polygon points="36,288 150,104 264,288" fill={mid} opacity="0.35" />
          <rect x="70" y="156" width="160" height="144" fill={deep} stroke={accent} strokeWidth="1.1" />
          <polygon points="62,156 150,114 238,156" fill={mid} stroke={accent} strokeWidth="1.1" />
          {[92, 126, 160, 194].map((x) => (
            <g key={x}>
              <rect x={x} y="176" width="16" height="24" fill={accent} opacity="0.72" />
              <rect x={x} y="216" width="16" height="24" fill={accent} opacity="0.45" />
            </g>
          ))}
          <rect x="136" y="256" width="28" height="44" fill={accent} opacity="0.85" />
        </g>
      );
    case 'bamboo_mist':
      return (
        <g>
          <circle cx="150" cy="148" r="56" fill={accent} opacity="0.18" />
          {[76, 108, 134, 174, 212].map((x, idx) => (
            <g key={x}>
              <line x1={x} y1="66" x2={x + (idx % 2 === 0 ? 4 : -4)} y2="314" stroke={accent} strokeWidth={idx === 2 ? '2.2' : '1.1'} opacity={0.5 + idx * 0.08} />
              <line x1={x - 5} y1={140 + idx * 18} x2={x + 5} y2={140 + idx * 18} stroke={deep} strokeWidth="1.5" />
              <line x1={x - 5} y1={220 - idx * 12} x2={x + 5} y2={220 - idx * 12} stroke={deep} strokeWidth="1.5" />
            </g>
          ))}
        </g>
      );
    case 'rose_shadow':
      return (
        <g>
          {Array.from({ length: 12 }).map((_, idx) => (
            <line
              key={idx}
              x1="44"
              y1={84 + idx * 18}
              x2="256"
              y2={106 + idx * 18}
              stroke={accent}
              strokeWidth="0.8"
              opacity={0.18 + (idx % 3) * 0.14}
            />
          ))}
          <circle cx="150" cy="192" r="40" fill={deep} stroke={accent} strokeWidth="1.2" />
          <circle cx="150" cy="192" r="24" fill="none" stroke={accent} strokeWidth="1" opacity="0.8" />
          <circle cx="150" cy="192" r="10" fill={accent} opacity="0.85" />
          <line x1="150" y1="232" x2="150" y2="306" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'chessboard':
      return (
        <g>
          {[0, 1, 2, 3].map((row) =>
            [0, 1, 2, 3].map((col) => {
              const filled = (row + col) % 2 === 0;
              return (
                <rect
                  key={`${row}-${col}`}
                  x={70 + col * 40}
                  y={114 + row * 40}
                  width="40"
                  height="40"
                  fill={filled ? accent : deep}
                  opacity={filled ? 0.24 : 0.78}
                  stroke={accent}
                  strokeWidth="0.5"
                />
              );
            })
          )}
          <circle cx="150" cy="194" r="22" fill={deep} stroke={accent} strokeWidth="1.5" />
          <circle cx="150" cy="194" r="6" fill={accent} />
        </g>
      );
    case 'hourglass':
      return (
        <g>
          <polygon points="88,92 212,92 150,192" fill={mid} opacity="0.55" stroke={accent} strokeWidth="1.2" />
          <polygon points="150,192 212,292 88,292" fill={deep} stroke={accent} strokeWidth="1.2" />
          <polygon points="124,292 176,292 150,248" fill={accent} opacity="0.78" />
          <line x1="78" y1="92" x2="222" y2="92" stroke={accent} strokeWidth="2" />
          <line x1="78" y1="292" x2="222" y2="292" stroke={accent} strokeWidth="2" />
        </g>
      );
    case 'train_bridge':
      return (
        <g>
          <line x1="24" y1="196" x2="276" y2="196" stroke={accent} strokeWidth="1.6" />
          {[56, 118, 180, 242].map((cx) => (
            <path
              key={cx}
              d={`M ${cx - 28} 308 L ${cx - 28} 234 A 28 28 0 0 1 ${cx + 28} 234 L ${cx + 28} 308`}
              fill="none"
              stroke={accent}
              strokeWidth="1.1"
              opacity="0.78"
            />
          ))}
          <rect x="92" y="182" width="116" height="12" fill={accent} opacity="0.8" />
        </g>
      );
    case 'mirror_portal':
      return (
        <g>
          <rect x="64" y="88" width="80" height="208" fill={mid} opacity="0.45" stroke={accent} strokeWidth="1" />
          <rect x="156" y="88" width="80" height="208" fill={deep} stroke={accent} strokeWidth="1" />
          <circle cx="150" cy="192" r="46" fill="none" stroke={accent} strokeWidth="1.4" />
          <line x1="150" y1="68" x2="150" y2="316" stroke={accent} strokeWidth="1.5" />
        </g>
      );
    case 'volcano_ash':
      return (
        <g>
          <circle cx="150" cy="148" r="64" fill={accent} opacity="0.18" />
          <polygon points="36,306 132,162 168,162 264,306" fill={deep} stroke={accent} strokeWidth="1.2" />
          <line x1="150" y1="74" x2="150" y2="162" stroke={accent} strokeWidth="1.2" strokeDasharray="4 4" />
          <circle cx="150" cy="148" r="14" fill={accent} opacity="0.9" />
        </g>
      );
    case 'venetian_arch':
      return (
        <g>
          <path d="M 62 308 L 62 164 A 88 88 0 0 1 238 164 L 238 308" fill={mid} opacity="0.4" stroke={accent} strokeWidth="1.2" />
          <path d="M 96 308 L 96 176 A 54 54 0 0 1 204 176 L 204 308" fill={deep} stroke={accent} strokeWidth="1" />
          <line x1="28" y1="256" x2="272" y2="256" stroke={accent} strokeWidth="0.9" opacity="0.7" />
          <line x1="68" y1="274" x2="232" y2="274" stroke={accent} strokeWidth="0.6" opacity="0.45" />
        </g>
      );
    case 'orbit_station':
      return (
        <g transform={`rotate(${angle}, 150, 190)`}>
          <circle cx="150" cy="190" r="82" fill="none" stroke={accent} strokeWidth="1.3" />
          <circle cx="150" cy="190" r="64" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.55" />
          <line x1="68" y1="190" x2="232" y2="190" stroke={accent} strokeWidth="1" />
          <line x1="150" y1="108" x2="150" y2="272" stroke={accent} strokeWidth="1" />
          <circle cx="150" cy="190" r="16" fill={deep} stroke={accent} strokeWidth="1.4" />
        </g>
      );
    case 'neon_rain':
      return (
        <g>
          {Array.from({ length: 14 }).map((_, idx) => {
            const x = 44 + idx * 16;
            const y1 = 74 + ((idx * 37) % 70);
            const len = 70 + ((idx * 29) % 110);
            return (
              <line
                key={idx}
                x1={x}
                y1={y1}
                x2={x}
                y2={y1 + len}
                stroke={accent}
                strokeWidth={idx % 3 === 0 ? '1.6' : '0.7'}
                opacity={0.35 + (idx % 4) * 0.16}
              />
            );
          })}
          <rect x="86" y="156" width="128" height="68" fill={deep} opacity="0.75" stroke={accent} strokeWidth="1.2" />
        </g>
      );
    case 'violin_bow':
      return (
        <g>
          {[-20, -10, 0, 10, 20].map((dx) => (
            <line key={dx} x1={150 + dx} y1="74" x2={150 + dx} y2="310" stroke={accent} strokeWidth="0.75" opacity="0.65" />
          ))}
          <line x1="58" y1="226" x2="242" y2="156" stroke={accent} strokeWidth="2.2" />
          <circle cx="150" cy="192" r="34" fill="none" stroke={accent} strokeWidth="1.1" />
        </g>
      );
    case 'crown_obsidian':
      return (
        <g>
          <polygon points="74,234 92,134 128,184 150,114 172,184 208,134 226,234" fill={deep} stroke={accent} strokeWidth="1.4" />
          <line x1="74" y1="252" x2="226" y2="252" stroke={accent} strokeWidth="1.2" />
          <circle cx="150" cy="102" r="5" fill={accent} />
        </g>
      );
    case 'island_fog':
      return (
        <g>
          <path d="M 46 218 Q 108 148 158 176 Q 210 132 256 218 Z" fill={mid} opacity="0.75" stroke={accent} strokeWidth="1" />
          <line x1="28" y1="218" x2="272" y2="218" stroke={accent} strokeWidth="1.1" />
          <path d="M 62 218 Q 112 270 158 248 Q 204 282 242 218" fill="none" stroke={accent} strokeWidth="0.7" opacity="0.45" />
        </g>
      );
    case 'prism_refraction':
      return (
        <g>
          <line x1="24" y1="204" x2="122" y2="178" stroke={accent} strokeWidth="1.6" />
          <polygon points="150,104 92,256 208,256" fill={deep} stroke={accent} strokeWidth="1.4" />
          <line x1="178" y1="178" x2="276" y2="152" stroke={accent} strokeWidth="1.3" opacity="0.9" />
          <line x1="184" y1="194" x2="276" y2="194" stroke={accent} strokeWidth="1" opacity="0.65" />
          <line x1="190" y1="210" x2="276" y2="238" stroke={accent} strokeWidth="0.8" opacity="0.45" />
        </g>
      );
    case 'theatre_curtain':
      return (
        <g>
          <path d="M 38 74 Q 98 184 56 308 L 38 308 Z" fill={mid} opacity="0.7" stroke={accent} strokeWidth="0.8" />
          <path d="M 262 74 Q 202 184 244 308 L 262 308 Z" fill={mid} opacity="0.7" stroke={accent} strokeWidth="0.8" />
          <ellipse cx="150" cy="284" rx="76" ry="12" fill={accent} opacity="0.24" stroke={accent} strokeWidth="0.9" />
          <polygon points="150,74 106,284 194,284" fill={accent} opacity="0.1" />
        </g>
      );
    case 'snow_pine':
      return (
        <g>
          <polygon points="150,92 108,188 192,188" fill={mid} opacity="0.65" stroke={accent} strokeWidth="1" />
          <polygon points="150,148 94,248 206,248" fill={deep} stroke={accent} strokeWidth="1.1" />
          <line x1="150" y1="248" x2="150" y2="298" stroke={accent} strokeWidth="1.6" />
          <line x1="36" y1="298" x2="264" y2="298" stroke={accent} strokeWidth="0.9" />
        </g>
      );
    case 'harbor_crane':
      return (
        <g>
          <line x1="44" y1="246" x2="256" y2="246" stroke={accent} strokeWidth="1.3" />
          <line x1="106" y1="112" x2="106" y2="294" stroke={accent} strokeWidth="1.4" />
          <line x1="194" y1="112" x2="194" y2="294" stroke={accent} strokeWidth="1.4" />
          <path d="M 44 246 Q 106 130 150 246 Q 194 130 256 246" fill="none" stroke={accent} strokeWidth="1" opacity="0.8" />
        </g>
      );
    case 'spiral_shell':
      return (
        <g fill="none" stroke={accent}>
          {[74, 58, 44, 30, 18, 8].map((r, idx) => (
            <circle
              key={r}
              cx={150 + idx * 3}
              cy={190 - idx * 2}
              r={r}
              strokeWidth={idx === 0 ? '1.3' : '0.9'}
              opacity={0.95 - idx * 0.11}
            />
          ))}
        </g>
      );
    case 'golden_ratio':
      return (
        <g fill="none" stroke={accent}>
          <rect x="46" y="96" width="208" height="196" strokeWidth="1.1" opacity="0.85" />
          <line x1="174" y1="96" x2="174" y2="292" strokeWidth="0.9" opacity="0.7" />
          <line x1="174" y1="214" x2="254" y2="214" strokeWidth="0.9" opacity="0.7" />
          <path d="M 46 292 A 128 128 0 0 1 174 164 A 80 80 0 0 1 254 244" strokeWidth="1.4" />
        </g>
      );
    case 'celestial_map':
    default:
      return (
        <g>
          <circle cx="150" cy="190" r="80" fill="none" stroke={accent} strokeWidth="0.9" opacity="0.65" />
          <circle cx="150" cy="190" r="52" fill="none" stroke={accent} strokeWidth="0.7" strokeDasharray="2 4" opacity="0.55" />
          <line x1="56" y1="190" x2="244" y2="190" stroke={accent} strokeWidth="0.6" opacity="0.4" />
          <line x1="150" y1="96" x2="150" y2="284" stroke={accent} strokeWidth="0.6" opacity="0.4" />
          <path d="M 88 228 Q 150 134 218 144" fill="none" stroke={accent} strokeWidth="1.3" />
          <circle cx="122" cy="170" r="3.5" fill={accent} />
          <circle cx="182" cy="150" r="4.5" fill={accent} />
          <circle cx="196" cy="222" r="2.8" fill={accent} />
        </g>
      );
  }
}

export function FilmPoster({
  movie,
  size = 'card',
  className = '',
}: FilmPosterProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [deep, mid, accent] = movie.palette;
  const accession = `NO. ${String(movie.id).padStart(3, '0')}`;
  const gradId = `poster-grad-${movie.id}-${size}`;

  if (movie.poster_path && !imgFailed) {
    return (
      <div
        className={`relative aspect-[2/3] w-full overflow-hidden bg-[#17386A] ${className}`}
      >
        <img
          src={resolveAssetUrl(movie.poster_path)}
          alt={`${movie.title} (${movie.release_year}) — ${movie.visual_note}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 border border-[#F3F1EC]/20"
        />
        <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between text-[10px] tracking-[0.18em] text-[#F3F1EC]/85 font-mono-tabular">
          <span>{accession}</span>
          <span>{movie.release_year}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[2/3] w-full overflow-hidden select-none ${className}`}
      role="img"
      aria-label={`${movie.title} (${movie.release_year}) — ${movie.visual_note}`}
    >
      <svg
        viewBox="0 0 300 450"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      >
        <defs>
          <radialGradient id={gradId} cx="50%" cy="38%" r="72%">
            <stop offset="0%" stopColor={mid} />
            <stop offset="68%" stopColor={deep} />
            <stop offset="100%" stopColor="#070708" />
          </radialGradient>
        </defs>

        <rect width="300" height="450" fill={`url(#${gradId})`} />

        {renderMotifArt(movie.motif, accent, mid, deep, movie.tmdb_id)}

        <rect
          x="14"
          y="14"
          width="272"
          height="422"
          fill="none"
          stroke={accent}
          strokeWidth="0.7"
          opacity="0.35"
        />

        <text
          x="26"
          y="36"
          fill={accent}
          fontSize="9.5"
          fontFamily="IBM Plex Mono, monospace"
          letterSpacing="2"
          opacity="0.82"
        >
          {accession}
        </text>
        <text
          x="274"
          y="36"
          textAnchor="end"
          fill={accent}
          fontSize="9.5"
          fontFamily="IBM Plex Mono, monospace"
          letterSpacing="2"
          opacity="0.82"
        >
          {movie.release_year}
        </text>

        <line
          x1="26"
          y1="348"
          x2="274"
          y2="348"
          stroke={accent}
          strokeWidth="0.6"
          opacity="0.32"
        />

        <text
          x="26"
          y="376"
          fill="#F3F1EC"
          fontSize={movie.title.length > 26 ? '15.5' : '18.5'}
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontWeight="600"
        >
          {movie.title.length > 30
            ? `${movie.title.slice(0, 29)}…`
            : movie.title}
        </text>

        <text
          x="26"
          y="398"
          fill="#CFCBC2"
          fontSize="10"
          fontFamily="Plus Jakarta Sans, sans-serif"
          opacity="0.82"
        >
          {movie.director.length > 32
            ? `${movie.director.slice(0, 31)}…`
            : movie.director}
        </text>

        <text
          x="26"
          y="420"
          fill={accent}
          fontSize="8.5"
          fontFamily="IBM Plex Mono, monospace"
          letterSpacing="1.4"
          opacity="0.72"
        >
          {movie.country.toUpperCase().slice(0, 26)}
        </text>
      </svg>
    </div>
  );
}
