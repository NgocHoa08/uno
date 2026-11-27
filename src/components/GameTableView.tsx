import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowUpDown,
  BookOpen,
  Clock,
  Home,
  RotateCcw,
  RotateCw,
  Settings,
  Smile,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { chooseAiDecision } from '../engine/ai';
import { CARD_COLORS, sortHand } from '../engine/deck';
import {
  callUno,
  catchUnoViolation,
  drawAction,
  finishByTimer,
  getCatchableSeats,
  getPlayableCardIds,
  handleTurnTimeout,
  passAfterDraw,
  playCard,
  resolveWild4Challenge,
} from '../engine/rules';
import { CardColor, GameState, UnoCard } from '../engine/types';
import { TRANSLATIONS } from '../i18n/translations';
import { PlayerProfile } from '../state/profileStore';
import { PlayerSeat } from './PlayerSeat';
import { UnoCardView } from './UnoCardView';

interface GameTableViewProps {
  initialState: GameState;
  profile: PlayerProfile;
  onExitLobby: () => void;
  onPlayAgain: () => void;
  onMatchFinished: (result: NonNullable<GameState['result']>) => void;
  onOpenSettings: () => void;
  onOpenRules: () => void;
  onToggleSound: () => void;
}

const COLOR_HEX: Record<CardColor, string> = {
  red: '#ec1c24',
  blue: '#0072ce',
  green: '#2fb147',
  yellow: '#ffd200',
};

const QUICK_EMOJIS = ['😂', '🔥', '👏', '😱', '😡', '😎'];

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${ss.toString().padStart(2, '0')}`;
}

export const GameTableView: React.FC<GameTableViewProps> = ({
  initialState,
  profile,
  onExitLobby,
  onPlayAgain,
  onMatchFinished,
  onOpenSettings,
  onOpenRules,
  onToggleSound,
}) => {
  const [game, setGame] = useState<GameState>(initialState);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [pendingSwapCard, setPendingSwapCard] = useState<UnoCard | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [bannerEventId, setBannerEventId] = useState<number | null>(null);
  const settledMatchIdRef = useRef<string | null>(null);

  const t = TRANSLATIONS[profile.language];
  const human = game.players[0];
  const playableIds = useMemo(() => getPlayableCardIds(game, 0), [game]);
  const catchableSeats = useMemo(() => getCatchableSeats(game, 0), [game]);

  // Reset local state when a new match starts
  useEffect(() => {
    setGame(initialState);
    setPendingWildCard(null);
    setPendingSwapCard(null);
    setBannerEventId(null);
  }, [initialState]);

  // Sound & confetti side effects on game events
  useEffect(() => {
    if (!game.lastEvent) return;
    setBannerEventId(game.lastEvent.id);
    const timer = window.setTimeout(() => setBannerEventId(null), 1600);

    switch (game.lastEvent.type) {
      case 'skip':
        soundEngine.skip();
        break;
      case 'reverse':
        soundEngine.reverse();
        break;
      case 'stack':
      case 'challenge_win':
      case 'challenge_fail':
        soundEngine.penaltyHit();
        break;
      case 'discard_all':
        soundEngine.discardAll();
        break;
      case 'uno':
        soundEngine.unoShout();
        break;
      case 'catch':
        soundEngine.catchAlarm();
        break;
      case 'draw':
        soundEngine.cardDraw();
        break;
      case 'play':
      case 'swap':
      case 'rotate':
        soundEngine.cardPlay();
        break;
      default:
        break;
    }

    return () => window.clearTimeout(timer);
  }, [game.lastEvent?.id]);

  // Notify parent & play confetti once match ends
  useEffect(() => {
    if (game.phase !== 'ended' || !game.result) return;
    if (settledMatchIdRef.current === game.id) return;
    settledMatchIdRef.current = game.id;

    onMatchFinished(game.result);
    if (game.result.humanWon) {
      soundEngine.win();
      confetti({
        particleCount: 110,
        spread: 75,
        origin: { y: 0.62 },
      });
    } else {
      soundEngine.lose();
    }
  }, [game.phase, game.result, game.id, onMatchFinished]);

  // 1-second Match & Turn Clocks
  useEffect(() => {
    if (game.phase === 'ended') return;

    const interval = window.setInterval(() => {
      setGame((prev) => {
        if (prev.phase === 'ended') return prev;

        // Global 3-minute timer check
        if (prev.config.matchDurationSec > 0) {
          const nextMatchTime = prev.matchTimeRemaining - 1;
          if (nextMatchTime <= 0) {
            return finishByTimer(prev);
          }
          if (nextMatchTime <= 10) {
            soundEngine.tick();
          }

          const nextTurnTime = prev.turnTimeRemaining - 1;
          if (nextTurnTime <= 0) {
            const timedOut = handleTurnTimeout({
              ...prev,
              matchTimeRemaining: nextMatchTime,
            });
            return { ...timedOut, matchTimeRemaining: nextMatchTime };
          }

          return {
            ...prev,
            matchTimeRemaining: nextMatchTime,
            turnTimeRemaining: nextTurnTime,
          };
        }

        // Unlimited match clock, still enforce per-turn countdown
        const nextTurnTime = prev.turnTimeRemaining - 1;
        if (nextTurnTime <= 0) {
          return handleTurnTimeout(prev);
        }
        return {
          ...prev,
          turnTimeRemaining: nextTurnTime,
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [game.phase, game.id]);

  // AI Turn Execution
  useEffect(() => {
    if (game.phase === 'ended') return;
    const isAiChallengeTarget =
      game.phase === 'awaiting_challenge' &&
      game.pendingChallenge &&
      game.pendingChallenge.targetSeat !== 0;
    const isAiTurn = game.phase === 'playing' && game.currentTurn !== 0;

    if (!isAiChallengeTarget && !isAiTurn) return;

    const actingSeat = isAiChallengeTarget
      ? game.pendingChallenge!.targetSeat
      : game.currentTurn;

    const delayMs = 760 + Math.floor(Math.random() * 340);
    const timer = window.setTimeout(() => {
      setGame((prev) => {
        const decision = chooseAiDecision(prev, actingSeat);
        if (!decision) return prev;

        if (decision.action === 'challenge') {
          return resolveWild4Challenge(prev, decision.doChallenge);
        }
        if (decision.action === 'draw') {
          return drawAction(prev, actingSeat);
        }
        if (decision.action === 'pass') {
          return passAfterDraw(prev, actingSeat);
        }

        let working = prev;
        if (decision.callUnoFirst) {
          working = callUno(working, actingSeat);
        }
        working = playCard(
          working,
          actingSeat,
          decision.cardId,
          decision.chosenColor,
          decision.swapTargetSeat
        );

        // Occasional playful bot emoji reaction when dropping big cards
        if (
          working.lastEvent &&
          (working.lastEvent.type === 'stack' || working.lastEvent.type === 'discard_all') &&
          Math.random() < 0.45
        ) {
          const target = ((actingSeat + 1) % 4) as 0 | 1 | 2 | 3;
          if (target !== 0) {
            const updatedPlayers = working.players.map((p) =>
              p.seat === target ? { ...p, lastReaction: { emoji: '😱', ts: Date.now() } } : p
            ) as GameState['players'];
            working = { ...working, players: updatedPlayers };
          }
        }

        return working;
      });
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [game.phase, game.currentTurn, game.drawnPlayableCardId, game.pendingChallenge, game.eventCounter]);

  // AI UNO Catch Window (~2.3s reaction delay so human has fair chance to yell UNO or Catch!)
  const vulnerableSeatsKey = game.players
    .filter((p) => p.hand.length === 1 && !p.unoSafe)
    .map((p) => p.seat)
    .join(',');

  useEffect(() => {
    if (game.phase !== 'playing' || !vulnerableSeatsKey) return;
    const victimSeat = Number(vulnerableSeatsKey.split(',')[0]) as 0 | 1 | 2 | 3;
    const victim = game.players[victimSeat];
    const botCatcher = game.players.find(
      (p) =>
        !p.isHuman &&
        p.seat !== victim.seat &&
        (!game.config.is2v2 || p.team !== victim.team)
    );
    if (!botCatcher) return;

    const timer = window.setTimeout(() => {
      setGame((prev) => catchUnoViolation(prev, botCatcher.seat, victim.seat));
    }, 2350);

    return () => window.clearTimeout(timer);
  }, [game.phase, vulnerableSeatsKey, game.config.is2v2]);

  const handleCardClick = (card: UnoCard) => {
    if (game.phase !== 'playing' || game.currentTurn !== 0) return;
    if (!playableIds.has(card.id)) return;

    if (card.color === 'wild') {
      soundEngine.click();
      setPendingWildCard(card);
      return;
    }

    if (game.config.allowSevenZero && card.value === '7' && human.hand.length > 1) {
      soundEngine.click();
      setPendingSwapCard(card);
      return;
    }

    setGame((prev) => playCard(prev, 0, card.id));
  };

  const handleSortHand = () => {
    soundEngine.click();
    setGame((prev) => {
      const updated = prev.players.map((p) =>
        p.seat === 0 ? { ...p, hand: sortHand(p.hand) } : p
      ) as GameState['players'];
      return { ...prev, players: updated };
    });
  };

  const handleHumanUnoOrCatch = () => {
    if (catchableSeats.length > 0) {
      setGame((prev) => catchUnoViolation(prev, 0, catchableSeats[0]));
      return;
    }
    setGame((prev) => callUno(prev, 0));
  };

  const handleSendEmoji = (emoji: string) => {
    soundEngine.click();
    setShowEmojiPicker(false);
    setGame((prev) => {
      const updated = prev.players.map((p) =>
        p.seat === 0 ? { ...p, lastReaction: { emoji, ts: Date.now() } } : p
      ) as GameState['players'];
      return { ...prev, players: updated };
    });
  };

  const canHumanCallUno =
    game.phase === 'playing' &&
    !human.unoSafe &&
    (human.hand.length === 1 || (human.hand.length === 2 && game.currentTurn === 0));

  const humanTurn = game.phase === 'playing' && game.currentTurn === 0;
  const recentDiscards = game.discardPile.slice(-3);
  const drawnCard = game.drawnPlayableCardId
    ? human.hand.find((c) => c.id === game.drawnPlayableCardId) ?? null
    : null;
  const humanReaction =
    human.lastReaction && Date.now() - human.lastReaction.ts < 2500 ? human.lastReaction.emoji : null;

  const modeBadgeLabel =
    game.config.mode === 'classic'
      ? 'CLASSIC'
      : game.config.mode === 'gowild'
        ? 'GO WILD'
        : game.config.mode === 'team2v2'
          ? '2V2 BUDDY'
          : 'FUN ROOM';

  return (
    <div
      className="arcade-bg"
      data-theme={profile.tableTheme}
      style={{
        height: '100vh',
        display: 'grid',
        gridTemplateRows: 'auto 1fr auto',
        overflow: 'hidden',
      }}
    >
      {/* TOP HUD */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          background: 'rgba(5, 11, 28, 0.52)',
          borderBottom: '1px solid rgba(255,255,255,0.14)',
          zIndex: 20,
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={onExitLobby}
            className="btn-arcade btn-glass"
            style={{ padding: '7px 12px', fontSize: 13 }}
          >
            <Home size={16} /> {t.backLobby}
          </button>

          <span
            style={{
              background: 'linear-gradient(90deg, #ff323b, #ff8800)',
              padding: '4px 12px',
              borderRadius: 999,
              fontFamily: 'var(--font-display)',
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            {modeBadgeLabel} ×{game.config.multiplier}
          </span>

          {game.config.allowStacking && (
            <span
              style={{
                background: 'rgba(255,255,255,0.14)',
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              Stack +2/+4
            </span>
          )}
          {game.config.allowDiscardAll && (
            <span
              style={{
                background: 'rgba(255,255,255,0.14)',
                padding: '3px 9px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              Discard All
            </span>
          )}
        </div>

        {/* 3:00 Match Clock */}
        {game.config.matchDurationSec > 0 && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 14px',
              borderRadius: 999,
              background: game.matchTimeRemaining <= 30 ? 'rgba(236, 28, 36, 0.85)' : 'rgba(0,0,0,0.45)',
              border: '1.5px solid rgba(255,255,255,0.28)',
              fontFamily: 'var(--font-display)',
              fontSize: 17,
              fontWeight: 700,
              color: game.matchTimeRemaining <= 30 ? '#ffd200' : '#ffffff',
            }}
          >
            <Clock size={16} />
            <span>{formatClock(game.matchTimeRemaining)}</span>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            onClick={onToggleSound}
            className="btn-arcade btn-glass"
            style={{ padding: '7px 10px' }}
            aria-label="Sound"
          >
            {profile.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button
            onClick={onOpenRules}
            className="btn-arcade btn-glass"
            style={{ padding: '7px 10px' }}
            aria-label="Rules"
          >
            <BookOpen size={16} />
          </button>
          <button
            onClick={onOpenSettings}
            className="btn-arcade btn-glass"
            style={{ padding: '7px 10px' }}
            aria-label="Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* MAIN TABLE ARENA */}
      <main
        style={{
          position: 'relative',
          display: 'grid',
          gridTemplateColumns: 'minmax(86px, 160px) 1fr minmax(86px, 160px)',
          gridTemplateRows: 'auto 1fr',
          alignItems: 'center',
          justifyItems: 'center',
          padding: '8px 12px',
          minHeight: 0,
        }}
      >
        {/* Top Seat (Seat 2) */}
        <div style={{ gridColumn: '1 / 4', gridRow: 1, zIndex: 10 }}>
          <PlayerSeat
            player={game.players[2]}
            position="top"
            isTurn={game.phase === 'playing' && game.currentTurn === 2}
            turnTimeRemaining={game.turnTimeRemaining}
            turnDurationSec={game.config.turnDurationSec}
            isPartner={game.config.is2v2}
            isCatchable={catchableSeats.includes(2)}
            onCatch={() => setGame((prev) => catchUnoViolation(prev, 0, 2))}
            cardBack={profile.cardBack}
            colorblindMode={profile.colorblindMode}
            partnerLabel={t.partner}
            catchLabel={t.catchBtn}
            cardsLabel={t.cardsLeft}
          />
        </div>

        {/* Left Seat (Seat 1) */}
        <div style={{ gridColumn: 1, gridRow: 2, zIndex: 10 }}>
          <PlayerSeat
            player={game.players[1]}
            position="left"
            isTurn={game.phase === 'playing' && game.currentTurn === 1}
            turnTimeRemaining={game.turnTimeRemaining}
            turnDurationSec={game.config.turnDurationSec}
            isPartner={false}
            isCatchable={catchableSeats.includes(1)}
            onCatch={() => setGame((prev) => catchUnoViolation(prev, 0, 1))}
            cardBack={profile.cardBack}
            colorblindMode={profile.colorblindMode}
            partnerLabel={t.partner}
            catchLabel={t.catchBtn}
            cardsLabel={t.cardsLeft}
          />
        </div>

        {/* CENTER PILES & DIRECTION RING */}
        <div
          style={{
            gridColumn: 2,
            gridRow: 2,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 28,
            padding: '24px 36px',
          }}
        >
          {/* Rotating Direction Orbit Ring */}
          <svg
            width="280"
            height="190"
            viewBox="0 0 280 190"
            style={{
              position: 'absolute',
              pointerEvents: 'none',
              opacity: 0.45,
              animation: `${game.direction === 1 ? 'spinSlowCw' : 'spinSlowCcw'} 18s linear infinite`,
            }}
          >
            <ellipse
              cx="140"
              cy="95"
              rx="126"
              ry="82"
              fill="none"
              stroke={COLOR_HEX[game.activeColor]}
              strokeWidth="4"
              strokeDasharray="24 16"
            />
          </svg>

          {/* Draw Pile */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  position: 'absolute',
                  top: 4,
                  left: 4,
                  width: '100%',
                  height: '100%',
                  borderRadius: 12,
                  background: '#090b12',
                  opacity: 0.65,
                }}
              />
              <UnoCardView
                faceDown
                size="md"
                cardBack={profile.cardBack}
                playable={humanTurn && game.drawnPlayableCardId === null && (playableIds.size === 0 || game.pendingDraw > 0)}
                onClick={
                  humanTurn && game.drawnPlayableCardId === null
                    ? () => setGame((prev) => drawAction(prev, 0))
                    : undefined
                }
                title={game.pendingDraw > 0 ? `+${game.pendingDraw}` : 'Draw Card'}
              />
              {game.pendingDraw > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: -12,
                    right: -12,
                    background: 'linear-gradient(155deg, #ff323b, #b30a11)',
                    border: '2px solid #ffd200',
                    color: '#ffffff',
                    fontFamily: 'var(--font-display)',
                    fontSize: 18,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    boxShadow: '0 6px 14px rgba(0,0,0,0.45)',
                    pointerEvents: 'none',
                  }}
                >
                  +{game.pendingDraw}
                </div>
              )}
            </div>
            <span style={{ fontSize: 11, fontWeight: 800, opacity: 0.78 }}>
              {game.drawPile.length}
            </span>
          </div>

          {/* Discard Pile & Active Color Glow */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                position: 'relative',
                width: 88,
                height: 120,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 16,
                boxShadow: `0 0 36px ${COLOR_HEX[game.activeColor]}aa`,
                transition: 'box-shadow 0.25s ease',
              }}
            >
              {recentDiscards.map((card, idx) => {
                const isTop = idx === recentDiscards.length - 1;
                const angle = isTop ? 0 : idx === 0 ? -9 : 7;
                return (
                  <div
                    key={card.id}
                    style={{
                      position: 'absolute',
                      transform: `rotate(${angle}deg)`,
                      zIndex: idx + 1,
                    }}
                  >
                    <UnoCardView
                      card={card}
                      size="md"
                      colorblindMode={profile.colorblindMode}
                    />
                  </div>
                );
              })}
            </div>

            {/* Active Color & Direction Pill */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(9, 17, 42, 0.85)',
                border: `2px solid ${COLOR_HEX[game.activeColor]}`,
                borderRadius: 999,
                padding: '3px 11px',
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: '50%',
                  background: COLOR_HEX[game.activeColor],
                }}
              />
              <span>{t.colors[game.activeColor]}</span>
              {game.direction === 1 ? <RotateCw size={13} /> : <RotateCcw size={13} />}
            </div>
          </div>

          {/* Floating Dramatic Event Toast */}
          {bannerEventId && game.lastEvent && (
            <div
              key={bannerEventId}
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                background: 'linear-gradient(155deg, #ffd200 0%, #ff7b00 100%)',
                color: '#1b1000',
                border: '2.5px solid #ffffff',
                borderRadius: 999,
                padding: '8px 20px',
                fontFamily: 'var(--font-display)',
                fontSize: 18,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
                animation: 'floatPop 1.55s ease forwards',
                zIndex: 60,
                pointerEvents: 'none',
              }}
            >
              {game.lastEvent.label}
            </div>
          )}
        </div>

        {/* Right Seat (Seat 3) */}
        <div style={{ gridColumn: 3, gridRow: 2, zIndex: 10 }}>
          <PlayerSeat
            player={game.players[3]}
            position="right"
            isTurn={game.phase === 'playing' && game.currentTurn === 3}
            turnTimeRemaining={game.turnTimeRemaining}
            turnDurationSec={game.config.turnDurationSec}
            isPartner={false}
            isCatchable={catchableSeats.includes(3)}
            onCatch={() => setGame((prev) => catchUnoViolation(prev, 0, 3))}
            cardBack={profile.cardBack}
            colorblindMode={profile.colorblindMode}
            partnerLabel={t.partner}
            catchLabel={t.catchBtn}
            cardsLabel={t.cardsLeft}
          />
        </div>
      </main>

      {/* BOTTOM HUMAN SEAT & FAN HAND */}
      <footer
        style={{
          position: 'relative',
          padding: '8px 16px 14px',
          background: 'linear-gradient(180deg, transparent 0%, rgba(5, 11, 28, 0.78) 45%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
          zIndex: 25,
        }}
      >
        {/* Contextual Turn / Stack / Drawn Card Prompts */}
        {humanTurn && drawnCard && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'rgba(13, 27, 68, 0.92)',
              border: '2px solid #ffd200',
              borderRadius: 999,
              padding: '6px 14px',
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <span>{t.playDrawnPrompt}</span>
            <button
              onClick={() => handleCardClick(drawnCard)}
              className="btn-arcade btn-green"
              style={{ padding: '5px 12px', fontSize: 12 }}
            >
              {t.playCardBtn}
            </button>
            <button
              onClick={() => setGame((prev) => passAfterDraw(prev, 0))}
              className="btn-arcade btn-glass"
              style={{ padding: '5px 12px', fontSize: 12 }}
            >
              {t.passTurnBtn}
            </button>
          </div>
        )}

        {humanTurn && game.pendingDraw > 0 && !drawnCard && (
          <div
            style={{
              background: 'rgba(236, 28, 36, 0.9)',
              border: '1.5px solid #ffd200',
              borderRadius: 999,
              padding: '5px 16px',
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            {t.drawStackHint.replace(/\{n\}/g, String(game.pendingDraw))}
          </div>
        )}

        {/* Controls Row + Hand Fan + UNO Button */}
        <div
          style={{
            width: '100%',
            maxWidth: 1120,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          {/* Left Player Status & Sort / Emoji */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, minWidth: 120 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8 }}>
              {humanReaction && (
                <div
                  style={{
                    position: 'absolute',
                    top: -36,
                    left: 8,
                    background: '#ffffff',
                    borderRadius: 999,
                    padding: '3px 9px',
                    fontSize: 19,
                    animation: 'reactionFloat 2.4s ease forwards',
                  }}
                >
                  {humanReaction}
                </div>
              )}

              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'linear-gradient(155deg, #2a6bff 0%, #0d2b7a 100%)',
                  border: humanTurn ? '3px solid #ffd200' : '2px solid rgba(255,255,255,0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  boxShadow: humanTurn ? '0 0 18px rgba(255,210,0,0.65)' : undefined,
                }}
              >
                {human.avatar}
              </div>

              <div>
                <div style={{ fontWeight: 900, fontSize: 14 }}>
                  {human.name} ({human.hand.length})
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: humanTurn ? '#ffd200' : 'rgba(255,255,255,0.65)' }}>
                  {humanTurn ? `${t.yourTurn} (${game.turnTimeRemaining}s)` : `• ${game.players[game.currentTurn].name}`}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, position: 'relative' }}>
              <button
                onClick={handleSortHand}
                className="btn-arcade btn-glass"
                style={{ padding: '6px 11px', fontSize: 12 }}
              >
                <ArrowUpDown size={14} /> {t.sortHand}
              </button>

              <button
                onClick={() => setShowEmojiPicker((v) => !v)}
                className="btn-arcade btn-glass"
                style={{ padding: '6px 10px' }}
                aria-label="Emoji"
              >
                <Smile size={15} />
              </button>

              {showEmojiPicker && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 42,
                    left: 0,
                    display: 'flex',
                    gap: 4,
                    background: 'rgba(9, 17, 42, 0.96)',
                    border: '1px solid rgba(255,255,255,0.25)',
                    borderRadius: 999,
                    padding: '5px 8px',
                    zIndex: 80,
                  }}
                >
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      onClick={() => handleSendEmoji(em)}
                      style={{ background: 'transparent', fontSize: 20, padding: '2px 4px' }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Fanned Human Hand */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
              overflowX: 'auto',
              padding: '22px 14px 4px',
              minHeight: 142,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {human.hand.map((card, idx) => {
                const isPlayable = playableIds.has(card.id);
                const shouldDim = humanTurn && !isPlayable;
                const overlap = human.hand.length > 12 ? -34 : human.hand.length > 8 ? -26 : -16;

                return (
                  <div
                    key={card.id}
                    style={{
                      marginLeft: idx === 0 ? 0 : overlap,
                      zIndex: idx + 1,
                    }}
                  >
                    <UnoCardView
                      card={card}
                      size="lg"
                      playable={isPlayable}
                      dimmed={shouldDim}
                      colorblindMode={profile.colorblindMode}
                      onClick={isPlayable ? () => handleCardClick(card) : undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Giant UNO! / CATCH! Arcade Button */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', minWidth: 96 }}>
            <button
              onClick={handleHumanUnoOrCatch}
              disabled={!canHumanCallUno && catchableSeats.length === 0}
              style={{
                width: 82,
                height: 82,
                borderRadius: '50%',
                background:
                  catchableSeats.length > 0
                    ? 'linear-gradient(155deg, #ff8800 0%, #c91118 100%)'
                    : 'linear-gradient(155deg, #ff3a42 0%, #a90f15 100%)',
                border: '4px solid #ffd200',
                color: '#ffd200',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontStyle: 'italic',
                fontSize: catchableSeats.length > 0 ? 15 : 21,
                textShadow: '2px 2px 0 #12141e',
                boxShadow: '0 8px 22px rgba(0,0,0,0.45)',
                opacity: canHumanCallUno || catchableSeats.length > 0 ? 1 : 0.42,
                animation: canHumanCallUno || catchableSeats.length > 0 ? 'pulseRing 1.05s infinite' : 'none',
                transition: 'opacity 0.15s ease',
              }}
            >
              {catchableSeats.length > 0 ? t.catchBtn : human.unoSafe && human.hand.length === 1 ? 'UNO ✓' : t.unoBtn}
            </button>
          </div>
        </div>
      </footer>

      {/* MODAL: Wild Color Picker */}
      {pendingWildCard && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 360, textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 16px', fontFamily: 'var(--font-display)', fontSize: 22 }}>
              {t.pickColorTitle}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {CARD_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    const cardId = pendingWildCard.id;
                    setPendingWildCard(null);
                    setGame((prev) => playCard(prev, 0, cardId, color));
                  }}
                  className="btn-arcade"
                  style={{
                    height: 74,
                    borderRadius: 18,
                    background: COLOR_HEX[color],
                    color: color === 'yellow' ? '#211500' : '#ffffff',
                    fontSize: 18,
                    border: '3px solid #ffffff',
                  }}
                >
                  {t.colors[color]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: 7-Swap Target Picker */}
      {pendingSwapCard && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 400, textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 14px', fontFamily: 'var(--font-display)', fontSize: 20 }}>
              {t.pickSwapTitle}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {([1, 2, 3] as const)
                .filter((s) => !game.config.is2v2 || game.players[s].team !== human.team)
                .map((s) => {
                  const p = game.players[s];
                  return (
                    <button
                      key={s}
                      onClick={() => {
                        const cardId = pendingSwapCard.id;
                        setPendingSwapCard(null);
                        setGame((prev) => playCard(prev, 0, cardId, undefined, s));
                      }}
                      className="btn-arcade btn-blue"
                      style={{ justifyContent: 'space-between', padding: '12px 18px', borderRadius: 14 }}
                    >
                      <span>
                        {p.avatar} {p.name}
                      </span>
                      <span>
                        {p.hand.length} {t.cardsLeft}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Wild +4 Challenge (for human victim) */}
      {game.phase === 'awaiting_challenge' && game.pendingChallenge?.targetSeat === 0 && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 430, textAlign: 'center' }}>
            <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)', fontSize: 23, color: '#ffd200' }}>
              {t.challengeTitle}
            </h3>
            <p style={{ margin: '0 0 18px', fontSize: 14.5, lineHeight: 1.5 }}>
              {t.challengeDesc
                .replace('{name}', game.players[game.pendingChallenge.offenderSeat].name)
                .replace('{color}', t.colors[game.activeColor])
                .replace('{prevColor}', t.colors[game.pendingChallenge.prevColor])}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                onClick={() => setGame((prev) => resolveWild4Challenge(prev, true))}
                className="btn-arcade btn-red"
                style={{ padding: '12px 18px', fontSize: 15 }}
              >
                {t.challengeBtn}
              </button>
              <button
                onClick={() => setGame((prev) => resolveWild4Challenge(prev, false))}
                className="btn-arcade btn-glass"
                style={{ padding: '11px 18px', fontSize: 14 }}
              >
                {t.acceptPlus4}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: End-of-Match Summary */}
      {game.phase === 'ended' && game.result && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ maxWidth: 500, textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-block',
                padding: '6px 22px',
                borderRadius: 999,
                background: game.result.humanWon
                  ? 'linear-gradient(90deg, #ffe042, #ff8800)'
                  : 'linear-gradient(90deg, #ff474f, #9e1218)',
                color: game.result.humanWon ? '#211500' : '#ffffff',
                fontFamily: 'var(--font-display)',
                fontSize: 28,
                fontWeight: 700,
                marginBottom: 6,
              }}
            >
              {game.result.humanWon
                ? game.config.is2v2
                  ? t.teamVictory
                  : t.victory
                : t.defeat}
            </div>

            <p style={{ margin: '4px 0 16px', fontSize: 13.5, opacity: 0.88 }}>
              {game.result.reason === 'time_up' ? t.timeUpReason : t.emptyHandReason}
            </p>

            {/* Score Table */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {game.result.summaries.map((s) => (
                <div
                  key={s.seat}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 14px',
                    borderRadius: 14,
                    background: s.isWinner ? 'rgba(66, 214, 93, 0.22)' : 'rgba(255,255,255,0.08)',
                    border: s.isHuman ? '1.5px solid #ffd200' : '1px solid rgba(255,255,255,0.14)',
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 20 }}>{s.avatar}</span>
                    <span>{s.name}</span>
                    {s.isWinner && <span>👑</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span style={{ fontSize: 12, opacity: 0.8 }}>
                      {s.cardsLeft} {t.cardsLeft} ({s.points} pts)
                    </span>
                    <span style={{ color: s.coinsDelta >= 0 ? '#42d65d' : '#ff6b71' }}>
                      {s.coinsDelta >= 0 ? `+${s.coinsDelta}` : s.coinsDelta} 🪙
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: '#ffd200', marginBottom: 16 }}>
              +{game.result.xpEarned} XP
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={onExitLobby}
                className="btn-arcade btn-glass"
                style={{ flex: 1, padding: '12px 16px', fontSize: 15 }}
              >
                {t.backLobby}
              </button>
              <button
                onClick={onPlayAgain}
                className="btn-arcade btn-green"
                style={{ flex: 1, padding: '12px 16px', fontSize: 15 }}
              >
                {t.playAgain}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
