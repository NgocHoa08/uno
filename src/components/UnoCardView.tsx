import React from 'react';
import { CardColor, UnoCard } from '../engine/types';
import { CardBackStyle } from '../state/profileStore';

interface UnoCardViewProps {
  card?: UnoCard;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  dimmed?: boolean;
  colorblindMode?: boolean;
  cardBack?: CardBackStyle;
  onClick?: () => void;
  style?: React.CSSProperties;
  className?: string;
  title?: string;
}

const COLORBLIND_GLYPHS: Record<CardColor, string> = {
  red: '●',
  blue: '▲',
  green: '■',
  yellow: '◆',
};

function getCornerLabel(card: UnoCard): string {
  switch (card.value) {
    case 'draw2':
      return '+2';
    case 'wild4':
      return '+4';
    case 'wild':
      return 'W';
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'discard_all':
      return '⇪';
    default:
      return card.value;
  }
}

function CenterGlyph({ card, size }: { card: UnoCard; size: 'xs' | 'sm' | 'md' | 'lg' }) {
  const iconScale = size === 'xs' ? 18 : size === 'sm' ? 26 : size === 'md' ? 36 : 44;

  if (card.value === 'skip') {
    return (
      <svg width={iconScale} height={iconScale} viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="none" stroke="#FFFFFF" strokeWidth="6" />
        <line x1="12" y1="36" x2="36" y2="12" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  }

  if (card.value === 'reverse') {
    return (
      <svg width={iconScale} height={iconScale} viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M15 20L27 8V14H36C37.1 14 38 14.9 38 16V22H27V27L15 20Z"
          fill="#FFFFFF"
          stroke="rgba(0,0,0,0.35)"
          strokeWidth="1.5"
        />
        <path
          d="M33 28L21 40V34H12C10.9 34 10 33.1 10 32V26H21V21L33 28Z"
          fill="#FFFFFF"
          stroke="rgba(0,0,0,0.35)"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (card.value === 'draw2') {
    return (
      <svg width={iconScale} height={iconScale} viewBox="0 0 48 48" aria-hidden="true">
        <rect
          x="10"
          y="15"
          width="17"
          height="24"
          rx="3.5"
          fill="#FFFFFF"
          stroke="#12141E"
          strokeWidth="2"
          transform="rotate(-10 18 27)"
        />
        <rect
          x="20"
          y="9"
          width="17"
          height="24"
          rx="3.5"
          fill="#FFFFFF"
          stroke="#12141E"
          strokeWidth="2"
          transform="rotate(8 28 21)"
        />
      </svg>
    );
  }

  if (card.value === 'discard_all') {
    return (
      <svg width={iconScale} height={iconScale} viewBox="0 0 48 48" aria-hidden="true">
        <rect x="11" y="16" width="15" height="21" rx="3" fill="rgba(255,255,255,0.65)" stroke="#12141E" strokeWidth="1.6" />
        <rect x="16" y="12" width="15" height="21" rx="3" fill="rgba(255,255,255,0.85)" stroke="#12141E" strokeWidth="1.6" />
        <rect x="21" y="8" width="15" height="21" rx="3" fill="#FFFFFF" stroke="#12141E" strokeWidth="1.8" />
        <path d="M28.5 14V24M24.5 20.5L28.5 25L32.5 20.5" stroke="#12141E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (card.value === 'wild') {
    return null;
  }

  if (card.value === 'wild4') {
    return (
      <svg width={iconScale + 4} height={iconScale + 4} viewBox="0 0 52 52" aria-hidden="true">
        <rect x="8" y="20" width="13" height="19" rx="2.5" fill="#EC1C24" stroke="#FFFFFF" strokeWidth="2" />
        <rect x="15" y="13" width="13" height="19" rx="2.5" fill="#0072CE" stroke="#FFFFFF" strokeWidth="2" />
        <rect x="23" y="18" width="13" height="19" rx="2.5" fill="#FFD200" stroke="#FFFFFF" strokeWidth="2" />
        <rect x="30" y="11" width="13" height="19" rx="2.5" fill="#2FB147" stroke="#FFFFFF" strokeWidth="2" />
      </svg>
    );
  }

  const underline = card.value === '6' || card.value === '9';
  return (
    <span className={`uno-card__digit ${underline ? 'uno-card__digit--underlined' : ''}`}>
      {card.value}
    </span>
  );
}

export const UnoCardView: React.FC<UnoCardViewProps> = ({
  card,
  faceDown = false,
  size = 'md',
  playable = false,
  dimmed = false,
  colorblindMode = false,
  cardBack = 'classic-uno',
  onClick,
  style,
  className = '',
  title,
}) => {
  const interactiveClasses = [
    'uno-card',
    `uno-card--${size}`,
    playable ? 'uno-card--playable' : '',
    dimmed ? 'uno-card--dimmed' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (faceDown || !card) {
    const logoSize = size === 'xs' ? 9 : size === 'sm' ? 13 : size === 'md' ? 17 : 20;
    return (
      <div
        className={interactiveClasses}
        onClick={onClick}
        style={style}
        title={title}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
      >
        <div className={`uno-card-back uno-card-back--${cardBack}`}>
          <div className="uno-card-back__oval">
            <span className="uno-card-back__logo" style={{ fontSize: `${logoSize}px` }}>
              UNO
            </span>
          </div>
        </div>
      </div>
    );
  }

  const cornerText = getCornerLabel(card);
  const symbol = colorblindMode && card.color !== 'wild' ? COLORBLIND_GLYPHS[card.color] : null;
  const isWild = card.color === 'wild';

  return (
    <div
      className={interactiveClasses}
      onClick={playable || onClick ? onClick : undefined}
      style={style}
      title={title}
      data-card-id={card.id}
      data-card-color={card.color}
      data-card-value={card.value}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick && !dimmed ? 0 : undefined}
      onKeyDown={
        onClick && !dimmed
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className={`uno-card__face uno-card__face--${card.color}`}>
        {isWild ? <div className="uno-card__wild-quad" /> : <div className="uno-card__oval" />}

        <span className="uno-card__corner uno-card__corner--tl">
          <span>{cornerText}</span>
          {symbol && <span style={{ fontSize: '0.68em' }}>{symbol}</span>}
        </span>

        <div className="uno-card__center">
          <CenterGlyph card={card} size={size} />
        </div>

        <span className="uno-card__corner uno-card__corner--br">
          <span>{cornerText}</span>
          {symbol && <span style={{ fontSize: '0.68em' }}>{symbol}</span>}
        </span>
      </div>
    </div>
  );
};
