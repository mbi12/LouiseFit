import { describe, expect, it } from 'vitest';
import { LIBRARY, findExercise, searchExercises } from './library';

describe('exercise library', () => {
  it('has no duplicate names', () => {
    const names = LIBRARY.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('has a cue, steps and a real alternative for every movement', () => {
    for (const e of LIBRARY) {
      expect(e.cue.length).toBeGreaterThan(15);
      expect(e.steps.length).toBeGreaterThan(0);
      expect(e.target.length).toBeGreaterThan(2);
      expect(e.recommended.sets).toBeGreaterThan(0);
      expect(e.recommended.reps).toBeGreaterThan(0);
      for (const alt of e.alternatives) {
        expect(findExercise(alt), `${e.name} -> ${alt}`).toBeTruthy();
      }
    }
  });

  it('finds a movement by name, muscle or equipment', () => {
    expect(searchExercises({ query: 'hip thrust' })[0].exercise.name).toBe('Hip thrust');
    expect(
      searchExercises({ query: 'glutes' }).some((r) => r.exercise.name === 'Hip thrust'),
    ).toBe(true);
    expect(
      searchExercises({ query: 'kettlebell' }).some((r) => r.exercise.name === 'Kettlebell swing'),
    ).toBe(true);
  });

  it('filters by group, equipment and level', () => {
    const core = searchExercises({ group: 'Core' });
    expect(core.every((r) => r.exercise.group === 'Core')).toBe(true);
    const bands = searchExercises({ equipment: 'Bands' });
    expect(bands.every((r) => r.exercise.equipment === 'Bands')).toBe(true);
    const easy = searchExercises({ level: 'Starting out' });
    expect(easy.every((r) => r.exercise.level === 'Starting out')).toBe(true);
  });

  it('puts favourites first and can show only them', () => {
    const results = searchExercises({ favourites: ['Squat'] });
    expect(results[0].exercise.name).toBe('Squat');
    const only = searchExercises({ favouritesOnly: true, favourites: ['Squat', 'Plank'] });
    expect(only.map((r) => r.exercise.name).sort()).toEqual(['Plank', 'Squat']);
  });

  it('includes her own movements, marked as hers', () => {
    const results = searchExercises({
      query: 'kickback',
      custom: [{ name: 'Cable kickback', group: 'Legs & glutes', equipment: 'Machine' }],
    });
    expect(results).toHaveLength(1);
    expect(results[0].custom).toBe(true);
  });

  it('returns nothing for a query that matches nothing, rather than everything', () => {
    expect(searchExercises({ query: 'zzzz' })).toEqual([]);
  });
});
