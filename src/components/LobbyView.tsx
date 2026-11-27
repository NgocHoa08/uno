import React, { useState } from 'react';
import {
  BookOpen,
  Coins,
  Flame,
  Plus,
  Settings,
  Sliders,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  CLASSIC_TIERS,
  DEFAULT_CUSTOM_CONFIG,
  GOWILD_TIERS,
  ModeTierOption,
  TEAM2V2_TIERS,
} from '../engine/presets';
import { RuleConfig } from '../engine/types';
import { TRANSLATIONS } from '../i18n/translations';
import { getLevelFromXp, PlayerProfile } from '../state/profileStore';

interface LobbyViewProps {
  profile: PlayerProfile;
  onStartMatch: (config: RuleConfig) => void;
  onRefillCoins: () => void;
  onOpenSettings: () => void;
  onOpenRules: () => void;
  onToggleSound: () => void;
  onToggleLanguage: () => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  profile,
  onStartMatch,
  onRefillCoins,
  onOpenSettings,
  onOpenRules,
  onToggleSound,
  onToggleLanguage,
}) => {
  const t = TRANSLATIONS[profile.language];
  const levelInfo = getLevelFromXp(profile.xp);

  const [classicTier, setClassicTier] = useState<ModeTierOption>(CLASSIC_TIERS[0]);
  const [goWildTier, setGoWildTier] = useState<ModeTierOption>(GOWILD_TIERS[0]);
  const [teamTier, setTeamTier] = useState<ModeTierOption>(TEAM2V2_TIERS[0]);
  const [customConfig, setCustomConfig] = useState<RuleConfig>(DEFAULT_CUSTOM_CONFIG);
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);

  const canAfford = (cost: number) => profile.coins >= cost;

  const renderTierButtons = (
    tiers: ModeTierOption[],
    selected: ModeTierOption,
    onSelect: (tier: ModeTierOption) => void
  ) => (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
      {tiers.map((tier) => {
        const active = tier.id === selected.id;
        return (
          <button
            key={tier.id}
            onClick={() => onSelect(tier)}
            style={{
              flex: 1,
              minWidth: 82,
              padding: '6px 8px',
              borderRadius: 10,
              background: active ? '#ffd200' : 'rgba(0,0,0,0.28)',
              color: active ? '#1b1400' : '#ffffff',
              fontWeight: 800,
              fontSize: 12,
              border: active ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
              transition: 'all 0.14s ease',
            }}
          >
            <div>{tier.label}</div>
            <div style={{ fontSize: 10, opacity: active ? 0.85 : 0.72 }}>
              🪙 {tier.config.entryCost} • x{tier.config.multiplier}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="arcade-bg"
      data-theme={profile.tableTheme}
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        padding: '16px 20px 28px',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          maxWidth: 1180,
          width: '100%',
          margin: '0 auto',
          zIndex: 2,
        }}
      >
        {/* Profile Pill */}
        <button
          onClick={onOpenSettings}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: 'rgba(9, 17, 42, 0.74)',
            border: '1.5px solid rgba(255,255,255,0.24)',
            borderRadius: 999,
            padding: '5px 16px 5px 6px',
            color: '#ffffff',
            boxShadow: '0 6px 18px rgba(0,0,0,0.3)',
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: 'linear-gradient(155deg, #2a6bff 0%, #0d2b7a 100%)',
              border: '2px solid #ffd200',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 22,
            }}
          >
            {profile.avatar}
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontWeight: 900, fontSize: 15, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{profile.name}</span>
              <span
                style={{
                  fontSize: 10,
                  background: '#ffd200',
                  color: '#1b1400',
                  borderRadius: 999,
                  padding: '1px 7px',
                  fontWeight: 900,
                }}
              >
                {t.level} {levelInfo.level}
              </span>
            </div>
            <div style={{ width: 104, height: 5, background: 'rgba(255,255,255,0.18)', borderRadius: 999, marginTop: 4 }}>
              <div
                style={{
                  width: `${Math.round((levelInfo.currentXp / levelInfo.nextLevelXp) * 100)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #42d65d, #ffd200)',
                  borderRadius: 999,
                }}
              />
            </div>
          </div>
        </button>

        {/* Coins & Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(9, 17, 42, 0.78)',
              border: '1.5px solid rgba(255, 210, 0, 0.55)',
              borderRadius: 999,
              padding: '5px 8px 5px 14px',
              fontWeight: 900,
              fontSize: 15,
            }}
          >
            <Coins size={18} color="#ffd200" />
            <span>{profile.coins.toLocaleString()}</span>
            <button
              onClick={onRefillCoins}
              title={t.refillCoins}
              className="btn-arcade btn-gold"
              style={{ padding: '4px 8px', fontSize: 12 }}
            >
              <Plus size={14} /> +1K
            </button>
          </div>

          <button
            onClick={onToggleLanguage}
            className="btn-arcade btn-glass"
            style={{ padding: '8px 12px', fontSize: 13 }}
          >
            {profile.language.toUpperCase()}
          </button>

          <button
            onClick={onToggleSound}
            className="btn-arcade btn-glass"
            style={{ padding: '8px 11px' }}
            aria-label="Toggle Sound"
          >
            {profile.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>

          <button
            onClick={onOpenRules}
            className="btn-arcade btn-glass"
            style={{ padding: '8px 11px' }}
            aria-label="Rules"
          >
            <BookOpen size={18} />
          </button>

          <button
            onClick={onOpenSettings}
            className="btn-arcade btn-glass"
            style={{ padding: '8px 11px' }}
            aria-label="Settings"
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Hero Logo & Stats Strip */}
      <section
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          marginTop: 18,
          marginBottom: 22,
          zIndex: 2,
        }}
      >
        <div
          style={{
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 38px',
            borderRadius: '50%',
            background: 'linear-gradient(155deg, #ff323b 0%, #c10d14 100%)',
            border: '4px solid #ffffff',
            transform: 'rotate(-6deg)',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5), 0 0 36px rgba(236, 28, 36, 0.45)',
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontStyle: 'italic',
              fontSize: 'clamp(40px, 6vw, 56px)',
              color: '#ffd200',
              letterSpacing: '-0.02em',
              textShadow: '3px 4px 0 #12141e, -2px -2px 0 #12141e',
            }}
          >
            UNO!
          </span>
        </div>

        <p style={{ margin: '14px 0 10px', fontSize: 15, fontWeight: 700, opacity: 0.9 }}>{t.subtitle}</p>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(0,0,0,0.32)',
              padding: '5px 14px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <Trophy size={15} color="#ffd200" /> {t.wins}: {profile.wins}/{profile.matches}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(0,0,0,0.32)',
              padding: '5px 14px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <Flame size={15} color="#ff7831" /> {t.streak}: {profile.currentStreak} (Best {profile.bestStreak})
          </span>
        </div>
      </section>

      {/* Main 4 Mode Cards Grid */}
      <main
        style={{
          maxWidth: 1180,
          width: '100%',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 16,
          zIndex: 2,
        }}
      >
        {/* CLASSIC */}
        <article
          style={{
            background: 'linear-gradient(160deg, #1b65dc 0%, #0d327d 100%)',
            border: '2px solid rgba(255,255,255,0.28)',
            borderRadius: 22,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 14px 32px rgba(0,0,0,0.35)',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  background: '#ffd200',
                  color: '#1b1400',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                108 CARDS
              </span>
              <Sparkles size={22} color="#ffd200" />
            </div>
            <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 26 }}>
              {t.modes.classicTitle}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, opacity: 0.9 }}>{t.modes.classicDesc}</p>
            {renderTierButtons(CLASSIC_TIERS, classicTier, setClassicTier)}
          </div>

          <button
            onClick={() => onStartMatch(classicTier.config)}
            disabled={!canAfford(classicTier.config.entryCost)}
            className="btn-arcade btn-green"
            style={{ width: '100%', marginTop: 16, padding: '12px 18px', fontSize: 16 }}
          >
            {t.playNow} • 🪙 {classicTier.config.entryCost}
          </button>
        </article>

        {/* GO WILD */}
        <article
          style={{
            background: 'linear-gradient(160deg, #8b1fe8 0%, #430f85 100%)',
            border: '2px solid rgba(255, 210, 0, 0.5)',
            borderRadius: 22,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 14px 32px rgba(0,0,0,0.4)',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  background: 'linear-gradient(90deg, #ff4081, #ffd200)',
                  color: '#12141e',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                HOT • DISCARD ALL
              </span>
              <Zap size={22} color="#ffd200" />
            </div>
            <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 26 }}>
              {t.modes.goWildTitle}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, opacity: 0.92 }}>{t.modes.goWildDesc}</p>
            {renderTierButtons(GOWILD_TIERS, goWildTier, setGoWildTier)}
          </div>

          <button
            onClick={() => onStartMatch(goWildTier.config)}
            disabled={!canAfford(goWildTier.config.entryCost)}
            className="btn-arcade btn-gold"
            style={{ width: '100%', marginTop: 16, padding: '12px 18px', fontSize: 16 }}
          >
            {t.playNow} • 🪙 {goWildTier.config.entryCost}
          </button>
        </article>

        {/* 2v2 BUDDY UP */}
        <article
          style={{
            background: 'linear-gradient(160deg, #139b56 0%, #0a5430 100%)',
            border: '2px solid rgba(255,255,255,0.28)',
            borderRadius: 22,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 14px 32px rgba(0,0,0,0.35)',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  background: '#ffffff',
                  color: '#0a5430',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                CO-OP TEAM
              </span>
              <Users size={22} color="#ffffff" />
            </div>
            <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 26 }}>
              {t.modes.team2v2Title}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, opacity: 0.92 }}>{t.modes.team2v2Desc}</p>
            {renderTierButtons(TEAM2V2_TIERS, teamTier, setTeamTier)}
          </div>

          <button
            onClick={() => onStartMatch(teamTier.config)}
            disabled={!canAfford(teamTier.config.entryCost)}
            className="btn-arcade btn-blue"
            style={{ width: '100%', marginTop: 16, padding: '12px 18px', fontSize: 16 }}
          >
            {t.playNow} • 🪙 {teamTier.config.entryCost}
          </button>
        </article>

        {/* FUN ROOM / CUSTOM */}
        <article
          style={{
            background: 'linear-gradient(160deg, #df4e1d 0%, #8a1d11 100%)',
            border: '2px solid rgba(255,255,255,0.28)',
            borderRadius: 22,
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            boxShadow: '0 14px 32px rgba(0,0,0,0.35)',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  background: '#12141e',
                  color: '#ffd200',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                {t.free.toUpperCase()}
              </span>
              <Sliders size={22} color="#ffd200" />
            </div>
            <h2 style={{ margin: '10px 0 6px', fontFamily: 'var(--font-display)', fontSize: 26 }}>
              {t.modes.customTitle}
            </h2>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, opacity: 0.92 }}>{t.modes.customDesc}</p>

            <button
              onClick={() => setShowCustomBuilder((v) => !v)}
              className="btn-arcade btn-glass"
              style={{ width: '100%', marginTop: 12, padding: '8px 12px', fontSize: 13 }}
            >
              <Sliders size={15} /> {showCustomBuilder ? '▲' : '▼'} {t.modes.customTitle}
            </button>
          </div>

          <button
            onClick={() => onStartMatch(customConfig)}
            className="btn-arcade btn-green"
            style={{ width: '100%', marginTop: 14, padding: '12px 18px', fontSize: 16 }}
          >
            {t.createMatch} ({t.free})
          </button>
        </article>
      </main>

      {/* Expandable Custom Rule Builder */}
      {showCustomBuilder && (
        <section
          style={{
            maxWidth: 1180,
            width: '100%',
            margin: '18px auto 0',
            background: 'rgba(9, 17, 42, 0.85)',
            border: '1.5px solid rgba(255,255,255,0.22)',
            borderRadius: 20,
            padding: 20,
            zIndex: 2,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12 }}>
            {(
              [
                ['is2v2', t.customRules.teamMode],
                ['goWildDeck', t.customRules.goWildDeck],
                ['allowStacking', t.customRules.stacking],
                ['allowDiscardAll', t.customRules.discardAll],
                ['allowSevenZero', t.customRules.sevenZero],
                ['allowChallengeWild4', t.customRules.challengeWild4],
                ['drawUntilPlayable', t.customRules.drawUntil],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  background: 'rgba(255,255,255,0.07)',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontSize: 13.5,
                  fontWeight: 700,
                }}
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(customConfig[key])}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setCustomConfig((prev) => ({
                      ...prev,
                      [key]: checked,
                      ...(key === 'allowStacking' && checked ? { allowChallengeWild4: false } : {}),
                      ...(key === 'allowChallengeWild4' && checked ? { allowStacking: false } : {}),
                    }));
                  }}
                  style={{ width: 18, height: 18 }}
                />
              </label>
            ))}

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                background: 'rgba(255,255,255,0.07)',
                padding: '10px 14px',
                borderRadius: 12,
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              <span>{t.customRules.timer3m}</span>
              <input
                type="checkbox"
                checked={customConfig.matchDurationSec > 0}
                onChange={(e) =>
                  setCustomConfig((prev) => ({
                    ...prev,
                    matchDurationSec: e.target.checked ? 180 : 0,
                  }))
                }
                style={{ width: 18, height: 18 }}
              />
            </label>
          </div>
        </section>
      )}
    </div>
  );
};
