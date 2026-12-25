// The shared template (troops, buildings, technologies), the races and the maps. data.json is
// dumped from the Godot game's scripts/data.gd by tools/dump_data.gd, so both play by the same numbers.
import D from './data.json';

export const Data = D;
export const CELL = D.CELL;

export const hasUnit = (race, role) => !D.RACES[race].missing.includes(role);
export const hasTech = (race, tech) => {
  if (D.RACES[race].missing.includes(tech)) return false;
  const t = D.TECHS[tech];
  return !(t.elite && !hasUnit(race, t.elite)) && hasBuilding(race, t.at);
};
/** A building exists for a race when it trains something or researches something for it. */
export const hasBuilding = (race, role) => ['hall', 'house', 'depot', 'tower', 'forge'].includes(role)
  || (D.BUILDINGS[role].trains || []).some((u) => hasUnit(race, u));
export const unitName = (race, role) => D.RACES[race].units[role] || D.UNITS[role].role;
export const buildingName = (race, role) => D.RACES[race].buildings[role] || D.BUILDINGS[role].role;
export const techName = (race, tech) => D.RACES[race].techs[tech] || tech;
export const ageName = (race, tier) => D.RACES[race].ages[Math.min(2, Math.max(0, tier - 1))];
export const costText = (c) => [c.g > 0 ? `${c.g} gold` : '', c.a > 0 ? `${c.a} aether` : ''].filter(Boolean).join(', ') || 'free';
