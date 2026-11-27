import React from 'react';
import { X } from 'lucide-react';
import { Language, TRANSLATIONS } from '../i18n/translations';
import {
  AVATAR_CHOICES,
  CardBackStyle,
  PlayerProfile,
  TableTheme,
} from '../state/profileStore';
import { UnoCardView } from './UnoCardView';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
  language: Language;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose, language }) => {
  if (!open) return null;
  const t = TRANSLATIONS[language];
  const isVi = language === 'vi';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>{t.rulesTitle}</h2>
          <button onClick={onClose} className="btn-arcade btn-glass" style={{ padding: '6px 10px' }} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 14, lineHeight: 1.5 }}>
          <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 14 }}>
            <strong>{isVi ? '1. Luật đánh bài cơ bản & Đồng hồ 3 phút' : '1. Core Play & 3-Minute Clock'}</strong>
            <p style={{ margin: '6px 0 0', opacity: 0.9 }}>
              {isVi
                ? 'Đánh lá bài cùng màu, cùng số/ký hiệu với lá trên cùng, hoặc lá Wild. Mỗi ván có đồng hồ đếm ngược 3:00 — nếu hết giờ, ai có tổng điểm bài trên tay thấp nhất sẽ thắng!'
                : 'Match the top card by color, number/symbol, or play a Wild. Every quick match runs on a 3:00 clock — if time runs out, lowest leftover hand points win!'}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 10, borderRadius: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
              <UnoCardView card={{ id: 'demo_da', color: 'blue', value: 'discard_all' }} size="xs" />
              <div>
                <div style={{ fontWeight: 800 }}>Discard All</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  {isVi ? 'Xả toàn bộ lá cùng màu trên tay trong 1 lượt (chế độ Go Wild).' : 'Dump all cards of that color at once (Go Wild).'}
                </div>
              </div>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.08)', padding: 10, borderRadius: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
              <UnoCardView card={{ id: 'demo_w4', color: 'wild', value: 'wild4' }} size="xs" />
              <div>
                <div style={{ fontWeight: 800 }}>Wild +4 & Challenge</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  {isVi ? 'Ở Classic, bạn có thể Thử Thách nếu nghi đối thủ vẫn còn màu cũ!' : 'In Classic, Challenge if you suspect they held the active color!'}
                </div>
              </div>
            </div>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 14 }}>
            <strong>{isVi ? '2. Nút UNO! & Bắt bài (+2)' : '2. UNO! Call & Catch (+2)'}</strong>
            <p style={{ margin: '6px 0 0', opacity: 0.9 }}>
              {isVi
                ? 'Khi còn 2 lá (sắp đánh xuống 1 lá) hoặc vừa còn 1 lá, bấm ngay nút UNO!. Nếu đối thủ quên bấm khi còn 1 lá, hãy bấm BẮT BÀI! để ép họ rút +2 lá.'
                : 'Tap UNO! before or right as you drop to 1 card. If an opponent forgets at 1 card, hit CATCH! to force them to draw +2!'}
            </p>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.08)', padding: 12, borderRadius: 14 }}>
            <strong>{isVi ? '3. Tính điểm UNO!™' : '3. Official Card Point Values'}</strong>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 13 }}>
              <span>0–9: {isVi ? 'Theo số' : 'Face value'}</span>
              <span>Skip / Rev / +2: 20 pts</span>
              <span>Discard All: 30 pts</span>
              <span>Wild / +4: 50 pts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  profile: PlayerProfile;
  onUpdate: (patch: Partial<PlayerProfile>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose, profile, onUpdate }) => {
  if (!open) return null;
  const t = TRANSLATIONS[profile.language];

  const themes: { id: TableTheme; label: string; swatch: string }[] = [
    { id: 'royal-blue', label: 'FB Royal Blue', swatch: '#164493' },
    { id: 'emerald-casino', label: 'Emerald Felt', swatch: '#0f5f47' },
    { id: 'neon-night', label: 'Neon Violet', swatch: '#32186b' },
  ];

  const backs: { id: CardBackStyle; label: string }[] = [
    { id: 'classic-uno', label: 'Classic' },
    { id: 'gold-vip', label: 'Gold VIP' },
    { id: 'cyber-violet', label: 'Cyber' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22 }}>{t.settingsTitle}</h2>
          <button onClick={onClose} className="btn-arcade btn-glass" style={{ padding: '6px 10px' }} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Name */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{t.profileName}</label>
            <input
              type="text"
              maxLength={14}
              value={profile.name}
              onChange={(e) => onUpdate({ name: e.target.value })}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.25)',
                background: 'rgba(0,0,0,0.28)',
                color: '#ffffff',
                fontSize: 15,
                fontWeight: 700,
              }}
            />
          </div>

          {/* Avatar */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{t.avatar}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {AVATAR_CHOICES.map((av) => (
                <button
                  key={av}
                  onClick={() => onUpdate({ avatar: av })}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    fontSize: 22,
                    background: profile.avatar === av ? '#ffd200' : 'rgba(255,255,255,0.1)',
                    border: profile.avatar === av ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.2)',
                  }}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          {/* Table Theme */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{t.tableTheme}</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {themes.map((th) => (
                <button
                  key={th.id}
                  onClick={() => onUpdate({ tableTheme: th.id })}
                  style={{
                    flex: 1,
                    padding: '9px 10px',
                    borderRadius: 12,
                    background: th.swatch,
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: 12,
                    border: profile.tableTheme === th.id ? '2.5px solid #ffd200' : '1px solid rgba(255,255,255,0.25)',
                  }}
                >
                  {th.label}
                </button>
              ))}
            </div>
          </div>

          {/* Card Back */}
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{t.cardBack}</label>
            <div style={{ display: 'flex', gap: 12 }}>
              {backs.map((b) => (
                <button
                  key={b.id}
                  onClick={() => onUpdate({ cardBack: b.id })}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    padding: 8,
                    borderRadius: 14,
                    background: profile.cardBack === b.id ? 'rgba(255,210,0,0.18)' : 'rgba(255,255,255,0.06)',
                    border: profile.cardBack === b.id ? '2px solid #ffd200' : '1px solid rgba(255,255,255,0.18)',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <UnoCardView faceDown size="xs" cardBack={b.id} />
                  <span>{b.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 14 }}>
              <span>{t.sound}</span>
              <input
                type="checkbox"
                checked={profile.soundEnabled}
                onChange={(e) => onUpdate({ soundEnabled: e.target.checked })}
                style={{ width: 18, height: 18 }}
              />
            </label>

            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 14 }}>
              <span>{t.colorblind}</span>
              <input
                type="checkbox"
                checked={profile.colorblindMode}
                onChange={(e) => onUpdate({ colorblindMode: e.target.checked })}
                style={{ width: 18, height: 18 }}
              />
            </label>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 14 }}>
              <span>{t.language}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {(['vi', 'en'] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onUpdate({ language: lang })}
                    className={`btn-arcade ${profile.language === lang ? 'btn-gold' : 'btn-glass'}`}
                    style={{ padding: '5px 12px', fontSize: 12 }}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
