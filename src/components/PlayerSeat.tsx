import React from 'react';
import { Player } from '../engine/types';
import { CardBackStyle } from '../state/profileStore';
import { UnoCardView } from './UnoCardView';

interface PlayerSeatProps {
  player: Player;
  position: 'left' | 'top' | 'right';
  isTurn: boolean;
  turnTimeRemaining: number;
  turnDurationSec: number;
  isPartner: boolean;
  isCatchable: boolean;
  onCatch: () => void;
  cardBack: CardBackStyle;
  colorblindMode: boolean;
  partnerLabel: string;
  catchLabel: string;
  cardsLabel: string;
}

export const PlayerSeat: React.FC<PlayerSeatProps> = ({
  player,
  position,
  isTurn,
  turnTimeRemaining,
  turnDurationSec,
  isPartner,
  isCatchable,
  onCatch,
  cardBack,
  colorblindMode,
  partnerLabel,
  catchLabel,
  cardsLabel,
}) => {
  const ratio = turnDurationSec > 0 ? Math.max(0, Math.min(1, turnTimeRemaining / turnDurationSec)) : 1;
  const radius = 29;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const timerColor = turnTimeRemaining <= 4 ? '#ff3b3f' : '#ffd200';
  const showReaction =
    player.lastReaction && Date.now() - player.lastReaction.ts < 2500 ? player.lastReaction.emoji : null;

  const visibleBackCount = Math.min(player.hand.length, 7);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: position === 'top' ? 'row' : 'column',
        alignItems: 'center',
        gap: position === 'top' ? '14px' : '8px',
        position: 'relative',
      }}
    >
      {/* Avatar & Turn Timer */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        {showReaction && (
          <div
            style={{
              position: 'absolute',
              top: '-34px',
              background: '#ffffff',
              color: '#12141e',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '20px',
              boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
              animation: 'reactionFloat 2.4s ease forwards',
              zIndex: 30,
            }}
          >
            {showReaction}
          </div>
        )}

        <div
          style={{
            position: 'relative',
            width: '66px',
            height: '66px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {isTurn && (
            <svg
              width="66"
              height="66"
              viewBox="0 0 66 66"
              style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}
            >
              <circle cx="33" cy="33" r={radius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="5" />
              <circle
                cx="33"
                cy="33"
                r={radius}
                fill="none"
                stroke={timerColor}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 0.3s linear, stroke 0.2s ease' }}
              />
            </svg>
          )}

          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: isPartner
                ? 'linear-gradient(155deg, #2fb147 0%, #0f6f3c 100%)'
                : 'linear-gradient(155deg, #2a4d96 0%, #162b5c 100%)',
              border: isTurn ? '2.5px solid #ffd200' : '2px solid rgba(255,255,255,0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              boxShadow: isTurn ? '0 0 18px rgba(255,210,0,0.6)' : '0 4px 12px rgba(0,0,0,0.35)',
            }}
          >
            {player.avatar}
          </div>

          {/* Card Count Pill */}
          <div
            style={{
              position: 'absolute',
              bottom: '-2px',
              right: '-6px',
              background: player.hand.length === 1 ? '#ec1c24' : '#12141e',
              border: '2px solid #ffffff',
              borderRadius: '999px',
              padding: '1px 7px',
              fontSize: '12px',
              fontWeight: 800,
              color: '#ffffff',
              boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
            }}
          >
            {player.hand.length}
          </div>
        </div>

        {/* Name & Badges */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '3px',
          }}
        >
          <div
            style={{
              background: isTurn ? 'rgba(255, 210, 0, 0.22)' : 'rgba(9, 17, 40, 0.72)',
              border: isTurn ? '1px solid #ffd200' : '1px solid rgba(255,255,255,0.18)',
              borderRadius: '999px',
              padding: '2px 10px',
              fontSize: '12px',
              fontWeight: 800,
              color: isTurn ? '#ffe875' : '#ffffff',
              whiteSpace: 'nowrap',
            }}
          >
            {player.name} • {player.hand.length} {cardsLabel}
          </div>

          {isPartner && (
            <span
              style={{
                background: 'linear-gradient(90deg, #2fb147, #178b37)',
                color: '#ffffff',
                fontSize: '10px',
                fontWeight: 900,
                letterSpacing: '0.06em',
                padding: '2px 8px',
                borderRadius: '999px',
              }}
            >
              {partnerLabel}
            </span>
          )}

          {player.unoSafe && player.hand.length === 1 && (
            <span
              style={{
                background: 'linear-gradient(90deg, #ec1c24, #ff6b00)',
                color: '#ffd200',
                fontFamily: 'var(--font-display)',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 8px',
                borderRadius: '999px',
                border: '1px solid #ffffff',
              }}
            >
              UNO!
            </span>
          )}

          {isCatchable && (
            <button
              onClick={onCatch}
              className="btn-arcade btn-red"
              style={{
                padding: '4px 10px',
                fontSize: '11px',
                animation: 'pulseRing 1.1s infinite',
              }}
            >
              {catchLabel}
            </button>
          )}
        </div>
      </div>

      {/* Seat Hand Preview: Face-up for 2v2 Partner, Face-down fan for opponents */}
      {isPartner ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '4px 8px',
            background: 'rgba(13, 84, 52, 0.45)',
            border: '1px solid rgba(74, 217, 99, 0.45)',
            borderRadius: '14px',
            maxWidth: '290px',
            overflowX: 'auto',
          }}
        >
          {player.hand.map((c, idx) => (
            <div key={c.id} style={{ marginLeft: idx === 0 ? 0 : -12 }}>
              <UnoCardView card={c} size="xs" colorblindMode={colorblindMode} />
            </div>
          ))}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: position === 'top' ? '56px' : '46px',
          }}
        >
          {Array.from({ length: visibleBackCount }).map((_, idx) => (
            <div
              key={idx}
              style={{
                marginLeft: idx === 0 ? 0 : -22,
                transform: `rotate(${(idx - (visibleBackCount - 1) / 2) * 5}deg)`,
              }}
            >
              <UnoCardView faceDown size="xs" cardBack={cardBack} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
