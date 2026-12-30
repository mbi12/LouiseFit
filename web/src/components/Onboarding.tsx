import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useToast } from './Toast';
import { Icon } from './Icon';
import { haptic } from '../haptics';
import { markOnboarded } from '../onboarding';
import { STUDY_SUBJECTS } from '../types';
import { CloudSheet } from './CloudSheet';

/**
 * The questions after the loading screen, on a phone that has not been set up.
 *
 * Three short steps, every answer a real setting this app already uses — her
 * name in the greeting, her age on Profile, the study goal behind the Home ring,
 * the water row, and the weekly workout and movement targets. Nothing is scored,
 * nothing is sent anywhere, and every answer can be changed later in Profile.
 *
 * Skipping is always one tap away and is remembered: an app that nags is worse
 * than one that asks once.
 */

const STEPS = ['You', 'Your subjects', 'Your day', 'Your week'] as const;

/** Whole numbers only, or nothing at all. Empty is allowed: she may not want to say. */
function toNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  return Number(trimmed);
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { settings, updateSettings, addSubject } = useStore();
  const notify = useToast();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(settings.name);
  // Her own subjects, exactly as Study keeps them. The six built-in ones are
  // always there, so only what she types is held here.
  const [subjects, setSubjects] = useState<string[]>(settings.subjects);
  const [draft, setDraft] = useState('');
  const [age, setAge] = useState(settings.age ? String(settings.age) : '');
  const [study, setStudy] = useState(String(settings.dailyStudyGoal));
  const [water, setWater] = useState(String(settings.waterGoal));
  const [workouts, setWorkouts] = useState(String(settings.weeklyWorkouts));
  const [move, setMove] = useState(String(settings.weeklyMoveMinutes));
  const [error, setError] = useState<string | null>(null);
  // A phone that is not new to her, only new to the app: one tap to the log.
  const [signingIn, setSigningIn] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Escape is the same as Skip, as it is on every sheet in the app, and the card
  // takes focus so a keyboard or screen reader starts inside the questions. The
  // handler reads the current Skip rather than the one from the first render, so
  // it saves what she has typed.
  const skipRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipRef.current();
    };
    window.addEventListener('keydown', onKey);
    cardRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /** Write back whatever she has given, ignoring anything that is not valid yet. */
  const save = () => {
    const patch: Parameters<typeof updateSettings>[0] = { name: name.trim().slice(0, 40) };
    const ageValue = toNumber(age);
    if (ageValue !== null && ageValue >= 10 && ageValue <= 120) patch.age = ageValue;
    const studyValue = toNumber(study);
    if (studyValue !== null && studyValue >= 5) patch.dailyStudyGoal = Math.min(studyValue, 600);
    const waterValue = toNumber(water);
    if (waterValue !== null && waterValue > 0) patch.waterGoal = Math.min(waterValue, 20);
    const workoutValue = toNumber(workouts);
    if (workoutValue !== null) patch.weeklyWorkouts = Math.min(workoutValue, 21);
    const moveValue = toNumber(move);
    if (moveValue !== null) patch.weeklyMoveMinutes = Math.min(moveValue, 1500);
    updateSettings(patch);
    // Adding is idempotent: a name already there, or one of the built-ins, is a no-op.
    for (const subject of subjects) addSubject(subject);
  };

  const addDraft = () => {
    const clean = draft.trim().slice(0, 30);
    if (!clean) return;
    const taken =
      STUDY_SUBJECTS.some((s) => s.toLowerCase() === clean.toLowerCase()) ||
      subjects.some((s) => s.toLowerCase() === clean.toLowerCase());
    if (taken) {
      notify(`${clean} is already on the list`);
      setDraft('');
      return;
    }
    setSubjects((list) => [...list, clean]);
    setDraft('');
    haptic('light');
  };

  const close = (saved: boolean) => {
    haptic('light');
    save();
    markOnboarded();
    if (saved) notify('Saved. Everything here can be changed in Profile.');
    onDone();
  };

  const next = () => {
    setError(null);
    if (step === 0) {
      const ageValue = toNumber(age);
      if (age.trim() && (ageValue === null || ageValue < 10 || ageValue > 120)) {
        setError('Age should be a whole number between 10 and 120.');
        return;
      }
      setStep(1);
      cardRef.current?.scrollIntoView?.({ block: 'start' });
      return;
    }
    if (step < STEPS.length - 1) {
      // A subject she typed but did not add is still an answer: take it.
      if (step === 1 && draft.trim()) addDraft();
      setStep(step + 1);
      cardRef.current?.scrollIntoView?.({ block: 'start' });
      return;
    }
    close(true);
  };

  const last = step === STEPS.length - 1;
  skipRef.current = () => close(false);

  return (
    <div className="onboard" role="dialog" aria-modal="true" aria-label="Welcome to LouiseFit">
      <div className="onboard__card" ref={cardRef} tabIndex={-1}>
        <div className="onboard__top">
          <span className="onboard__count">
            {step + 1} of {STEPS.length}
          </span>
          <button type="button" className="onboard__skip" onClick={() => close(false)}>
            Skip
          </button>
        </div>
        {step === 0 && (
          <button type="button" className="onboard__skip onboard__signin" onClick={() => setSigningIn(true)}>
            I already have a username and password
          </button>
        )}

        {step === 0 && (
          <>
            <h2 className="onboard__title">First, you</h2>
            <p className="onboard__line">
              Only what you want to give. Nothing here leaves this phone unless you later turn on
              the cloud copy — and even then it is encrypted first. Every answer can be changed in
              Profile.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="onboard-name">
                Name
              </label>
              <input
                id="onboard-name"
                className="input"
                placeholder="Your first name"
                autoComplete="given-name"
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="onboard-age">
                Age
              </label>
              <input
                id="onboard-age"
                className="input"
                placeholder="Optional"
                inputMode="numeric"
                maxLength={3}
                value={age}
                onChange={(e) => setAge(e.target.value.replace(/[^\d]/g, ''))}
              />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 className="onboard__title">Your subjects</h2>
            <p className="onboard__line">
              Add any subject you study — there is no list to choose from. Mathematics, Science,
              English, History, Geography and Other are always there; these sit beside them, and
              Study lets you change them later.
            </p>
            <div className="onboard__add">
              <div className="field" style={{ flex: 1 }}>
                <label className="field__label" htmlFor="onboard-subject">
                  Add a subject
                </label>
                <input
                  id="onboard-subject"
                  className="input"
                  placeholder="e.g. Biology"
                  maxLength={30}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDraft();
                    }
                  }}
                />
              </div>
              <button type="button" className="btn btn--secondary" onClick={addDraft}>
                <Icon name="plus" size={16} />
                Add
              </button>
            </div>
            {subjects.length === 0 ? (
              <p className="tiny">Nothing added yet — the six built-in subjects are already there.</p>
            ) : (
              <div className="chip-row" role="list" aria-label="Your subjects">
                {subjects.map((subject) => (
                  <span key={subject} className="chip chip--accent onboard__chip" role="listitem">
                    {subject}
                    <button
                      type="button"
                      className="onboard__chip-x"
                      onClick={() => setSubjects((list) => list.filter((s) => s !== subject))}
                      aria-label={`Remove ${subject}`}
                    >
                      <Icon name="close" size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="onboard__title">Your day</h2>
            <p className="onboard__line">
              Two targets, in the units the app already counts in. They are yours to set low and
              raise later.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="onboard-study">
                Study goal, minutes a day
              </label>
              <input
                id="onboard-study"
                className="input"
                inputMode="numeric"
                maxLength={3}
                value={study}
                onChange={(e) => setStudy(e.target.value.replace(/[^\d]/g, ''))}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="onboard-water">
                Glasses of water a day
              </label>
              <input
                id="onboard-water"
                className="input"
                inputMode="numeric"
                maxLength={2}
                value={water}
                onChange={(e) => setWater(e.target.value.replace(/[^\d]/g, ''))}
              />
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="onboard__title">Your week</h2>
            <p className="onboard__line">
              How much training you are aiming for. Progress measures against these numbers and
              never against anyone else.
            </p>
            <div className="field">
              <label className="field__label" htmlFor="onboard-workouts">
                Workouts a week
              </label>
              <input
                id="onboard-workouts"
                className="input"
                inputMode="numeric"
                maxLength={2}
                value={workouts}
                onChange={(e) => setWorkouts(e.target.value.replace(/[^\d]/g, ''))}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="onboard-move">
                Minutes of movement a week
              </label>
              <input
                id="onboard-move"
                className="input"
                inputMode="numeric"
                maxLength={4}
                value={move}
                onChange={(e) => setMove(e.target.value.replace(/[^\d]/g, ''))}
              />
            </div>
          </>
        )}

        {error && (
          <p className="onboard__error" role="alert">
            {error}
          </p>
        )}

        <div className="onboard__actions">
          <button type="button" className="btn btn--primary btn--block" onClick={next}>
            <Icon name={last ? 'check' : 'chevronRight'} size={17} />
            {last ? 'Start' : 'Continue'}
          </button>
          {step > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <Icon name="chevronLeft" size={17} />
              Back
            </button>
          )}
        </div>
      </div>
      {signingIn && (
        <CloudSheet
          mode="restore"
          onClose={() => setSigningIn(false)}
          onDone={() => {
            // Nothing from these questions is saved: the log that just came
            // back already has her name, age and goals, and the blank fields on
            // this card must not overwrite them.
            haptic('light');
            markOnboarded();
            setSigningIn(false);
            notify('Your log is back');
            onDone();
          }}
        />
      )}
    </div>
  );
}
