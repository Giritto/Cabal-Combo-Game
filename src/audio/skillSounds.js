
// Plays SkillSounds/skill_<ID>.ogg when a skill is used.

export const SOUND_BASE_URL = '';

const SOUND_BASE = SOUND_BASE_URL.replace(/\/$/, '') || './SkillSounds';

const SERIES_IDS = Array.from({ length: 28 }, (_, i) => 100 + i);

export const SOUND_ALIASES = Object.fromEntries(
  [424, 525].flatMap((base) => SERIES_IDS.map((id, i) => [base + i, id])),
);

export const soundId = (skill) => SOUND_ALIASES[skill.id] ?? skill.id;

export const soundFile = (skill) =>
  `skill_${String(soundId(skill)).padStart(3, '0')}.ogg`;

const MAX_LATE = 0.15;

export class SkillSounds {
  constructor() {
    this.buffers = new Map();
    this.context = null;
    this.master = null;
    this.volume = 0.7;
  }

  _open() {
    if (!this.context) {
      this.context = new AudioContext({ latencyHint: 'interactive' });
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.context.destination);
    }

    return this.context;
  }

  setVolume(volume) {
    this.volume = volume;

    if (this.master) {
      this.master.gain.value = volume;
    }
  }

  async load(skill) {
    const id = soundId(skill);

    if (!this.buffers.has(id)) {
      const pending = fetch(`${SOUND_BASE}/${soundFile(skill)}`)
        .then((res) => {
          if (!res.ok) throw new Error('Missing sound');
          return res.arrayBuffer();
        })
        .then((data) => this._open().decodeAudioData(data))
        .catch(() => null);

      this.buffers.set(id, pending);
    }

    return (await this.buffers.get(id)) !== null;
  }

  async play(skill) {
    const pressed = performance.now();
    const context = this._open();

    if (context.state === 'suspended') {
      context.resume();
    }

    await this.load(skill);

    const buffer = await this.buffers.get(soundId(skill));

    if (!buffer || performance.now() - pressed > MAX_LATE * 1000) {
      return;
    }

    // Independent source for every skill.
    const source = context.createBufferSource();

    source.buffer = buffer;
    source.connect(this.master);

    source.onended = () => source.disconnect();

    source.start();
  }
}

/** Plays sounds for skills and Combo Start. */
export function connectSounds(engine, sounds, getStarter) {
  let castId = engine.getSnapshot().cast?.id ?? 0;
  let status = engine.getSnapshot().status;

  return engine.subscribe(() => {
    const snap = engine.getSnapshot();

    if (snap.cast && snap.cast.id !== castId) {
      castId = snap.cast.id;
      sounds.play(snap.cast.skill);
    } else if (
      snap.status === 'START_DELAY' &&
      status !== 'START_DELAY'
    ) {
      sounds.play(getStarter());
    }

    status = snap.status;
  });
}
