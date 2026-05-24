import type { StorySave, StoryEntry, PlayerChoice, CharacterState, GameState } from "./types";

const SAVE_KEY_PREFIX = "boardgame-story-save";

export function getStorySaveKey(gameId: string): string {
  return `${SAVE_KEY_PREFIX}-${gameId}`;
}

/** Load story save for a specific game */
export function loadStorySave(gameId: string): StorySave | null {
  try {
    const raw = localStorage.getItem(getStorySaveKey(gameId));
    if (!raw) return null;
    return JSON.parse(raw) as StorySave;
  } catch {
    return null;
  }
}

/** Save story save to localStorage */
export function persistStorySave(save: StorySave): void {
  try {
    const updated = { ...save, lastUpdated: Date.now() };
    localStorage.setItem(getStorySaveKey(save.gameId), JSON.stringify(updated));
  } catch {
    // ignore localStorage errors
  }
}

/** Create a default empty story save */
export function createDefaultStorySave(gameId: string, gameName: string): StorySave {
  return {
    gameId,
    gameName,
    worldState: {},
    characters: {},
    storyHistory: [],
    currentChapter: "序章",
    importantEvents: [],
    playerChoices: [],
    storySummary: [],
    lastUpdated: Date.now(),
  };
}

/** Append a story entry and auto-save */
export function appendStoryEntry(save: StorySave, entry: StoryEntry): StorySave {
  const updated: StorySave = {
    ...save,
    storyHistory: [...save.storyHistory, entry],
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Add a player choice and auto-save */
export function addPlayerChoice(save: StorySave, choice: PlayerChoice): StorySave {
  const updated: StorySave = {
    ...save,
    playerChoices: [...save.playerChoices, choice],
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Update or add a character and auto-save */
export function updateCharacter(save: StorySave, character: CharacterState): StorySave {
  const updated: StorySave = {
    ...save,
    characters: { ...save.characters, [character.name]: character },
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Update world state and auto-save */
export function updateWorldState(
  save: StorySave,
  key: string,
  value: unknown
): StorySave {
  const updated: StorySave = {
    ...save,
    worldState: { ...save.worldState, [key]: value },
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Add an important event and auto-save */
export function addImportantEvent(save: StorySave, event: string): StorySave {
  if (save.importantEvents.includes(event)) return save;
  const updated: StorySave = {
    ...save,
    importantEvents: [...save.importantEvents, event],
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Update story summary and auto-save */
export function updateStorySummary(save: StorySave, summary: string[]): StorySave {
  const updated: StorySave = {
    ...save,
    storySummary: summary,
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Set current chapter and auto-save */
export function setCurrentChapter(save: StorySave, chapter: string): StorySave {
  const updated: StorySave = {
    ...save,
    currentChapter: chapter,
    lastUpdated: Date.now(),
  };
  persistStorySave(updated);
  return updated;
}

/** Build a story save from game state and existing entries */
export function buildStorySaveFromGameState(
  gameState: GameState,
  existingSave?: StorySave | null
): StorySave {
  if (existingSave && existingSave.gameId === gameState.configId) {
    return {
      ...existingSave,
      gameName: gameState.gameName,
      storyHistory: gameState.story.entries.map((e) => ({ ...e })),
      lastUpdated: Date.now(),
    };
  }
  return createDefaultStorySave(gameState.configId, gameState.gameName);
}

/** Extract characters from game state (players + NPCs from global fields) */
export function extractCharactersFromGameState(gameState: GameState): Record<string, CharacterState> {
  const chars: Record<string, CharacterState> = {};
  gameState.players.forEach((p) => {
    chars[p.name] = {
      name: p.name,
      description: `玩家 ${p.name}`,
      alive: true,
      relationship: {},
      attributes: { ...p.fields },
    };
  });
  return chars;
}

/** Check if save needs summary compression (> 20 entries) */
export function needsSummaryCompression(save: StorySave): boolean {
  return save.storyHistory.length > 20 && save.storySummary.length === 0;
}

/** List all saved story games */
export function listSavedStoryGames(): { gameId: string; gameName: string; lastUpdated: number }[] {
  const results: { gameId: string; gameName: string; lastUpdated: number }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(SAVE_KEY_PREFIX)) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const save = JSON.parse(raw) as StorySave;
          results.push({
            gameId: save.gameId,
            gameName: save.gameName,
            lastUpdated: save.lastUpdated,
          });
        }
      }
    }
  } catch {
    // ignore
  }
  return results.sort((a, b) => b.lastUpdated - a.lastUpdated);
}

/** Delete a story save */
export function deleteStorySave(gameId: string): void {
  try {
    localStorage.removeItem(getStorySaveKey(gameId));
  } catch {
    // ignore
  }
}
