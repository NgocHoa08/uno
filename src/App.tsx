import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { GameTableView } from './components/GameTableView';
import { LobbyView } from './components/LobbyView';
import { RulesModal, SettingsModal } from './components/Modals';
import { startMatch } from './engine/rules';
import { GameState, RuleConfig } from './engine/types';
import { loadProfile, PlayerProfile, saveProfile } from './state/profileStore';

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [activeMatch, setActiveMatch] = useState<GameState | null>(null);
  const [lastConfig, setLastConfig] = useState<RuleConfig | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    soundEngine.enabled = profile.soundEnabled;
    saveProfile(profile);
  }, [profile]);

  const updateProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleStartMatch = useCallback(
    (config: RuleConfig) => {
      if (profile.coins < config.entryCost) return;
      soundEngine.click();
      const match = startMatch(config, {
        name: profile.name,
        avatar: profile.avatar,
        coins: profile.coins,
      });
      setLastConfig(config);
      setActiveMatch(match);
    },
    [profile.coins, profile.name, profile.avatar]
  );

  const handleMatchFinished = useCallback((result: NonNullable<GameState['result']>) => {
    setProfile((prev) => {
      const nextStreak = result.humanWon ? prev.currentStreak + 1 : 0;
      return {
        ...prev,
        coins: Math.max(0, prev.coins + result.humanCoinsDelta),
        xp: prev.xp + result.xpEarned,
        wins: prev.wins + (result.humanWon ? 1 : 0),
        matches: prev.matches + 1,
        currentStreak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
    });
  }, []);

  const handlePlayAgain = useCallback(() => {
    if (!lastConfig) return;
    if (profile.coins < lastConfig.entryCost) {
      setActiveMatch(null);
      return;
    }
    handleStartMatch(lastConfig);
  }, [lastConfig, profile.coins, handleStartMatch]);

  const handleRefillCoins = useCallback(() => {
    soundEngine.unoShout();
    setProfile((prev) => ({ ...prev, coins: prev.coins + 1000 }));
  }, []);

  return (
    <>
      {activeMatch ? (
        <GameTableView
          initialState={activeMatch}
          profile={profile}
          onExitLobby={() => {
            soundEngine.click();
            setActiveMatch(null);
          }}
          onPlayAgain={handlePlayAgain}
          onMatchFinished={handleMatchFinished}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenRules={() => setRulesOpen(true)}
          onToggleSound={() => updateProfile({ soundEnabled: !profile.soundEnabled })}
        />
      ) : (
        <LobbyView
          profile={profile}
          onStartMatch={handleStartMatch}
          onRefillCoins={handleRefillCoins}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenRules={() => setRulesOpen(true)}
          onToggleSound={() => updateProfile({ soundEnabled: !profile.soundEnabled })}
          onToggleLanguage={() =>
            updateProfile({ language: profile.language === 'vi' ? 'en' : 'vi' })
          }
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} language={profile.language} />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        onUpdate={updateProfile}
      />
    </>
  );
}

export default App;
