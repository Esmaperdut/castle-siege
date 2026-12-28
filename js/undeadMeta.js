// js/undeadMeta.js
// Metadata for the Undead Host (units are painted by js/undeadArt.js, engines by
// js/undeadSiegeArt.js). Kept art-free so the simulation can import it.

export const UNDEAD_UNIT_TYPES = {
  undead_gravedigger: { id: 'undead_gravedigger', name: 'Gravedigger', faction: 'undead', hitPhase: 0.48, baseScale: 1.0, barY: -40, barW: 16 }, // (garrison only)
  undead_skeleton: { id: 'undead_skeleton', name: 'Skeleton Spearman', faction: 'undead', hitPhase: 0.41, baseScale: 1.0, barY: -38, barW: 16 },
  undead_swordsman: { id: 'undead_swordsman', name: 'Skeleton Swordsman', faction: 'undead', hitPhase: 0.45, baseScale: 1.0, barY: -38, barW: 16 },
  undead_zombie: { id: 'undead_zombie', name: 'Plague Zombie', faction: 'undead', hitPhase: 0.48, baseScale: 1.0, barY: -34, barW: 16 },
  undead_archer: { id: 'undead_archer', name: 'Barrow Bowman', faction: 'undead', hitPhase: 0.60, baseScale: 1.0, barY: -38, barW: 15 },
  undead_rider: { id: 'undead_rider', name: 'Dread Rider', faction: 'undead', hitPhase: 0.50, baseScale: 1.05, barY: -56, barW: 24 },
  undead_wraith: { id: 'undead_wraith', name: 'Shroud Reaper', faction: 'undead', hitPhase: 0.50, baseScale: 1.0, barY: -48, barW: 16 },
  undead_hulk: { id: 'undead_hulk', name: 'Charnel Hulk', faction: 'undead', hitPhase: 0.58, baseScale: 1.55, barY: -80, barW: 32 },
  undead_mourner: { id: 'undead_mourner', name: 'Mourner', faction: 'undead', hitPhase: 0.50, baseScale: 1.0, barY: -36, barW: 15 },
  undead_lord: { id: 'undead_lord', name: 'The Late Lord Tallow', faction: 'undead', hitPhase: 0.58, baseScale: 1.35, barY: -118, barW: 44 },
  undead_widow: { id: 'undead_widow', name: 'Mother Tallow', faction: 'undead', hitPhase: 0.50, baseScale: 1.12, barY: -56, barW: 18 }, // (walks with the funeral: never in the fight)
};

export function isUndeadType(type) {
  return !!UNDEAD_UNIT_TYPES[type];
}
