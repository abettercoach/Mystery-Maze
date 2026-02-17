// Simple audio manager using existing WAV files.

const yesSounds = ["YES01.wav", "YES02.wav", "YES03.wav"];
const noSounds = ["NO02.wav", "NO04.wav", "NO05.wav"];
const celebrateSound = "CELEBRATE.wav";

// Assumes audio files live at ../audio/ relative to this JS file.
function makeAudio(path) {
  const audio = new Audio(path);
  audio.preload = "auto";
  return audio;
}

const yesClips = yesSounds.map((name) => makeAudio(`../audio/${name}`));
const noClips = noSounds.map((name) => makeAudio(`../audio/${name}`));
const celebrateClip = makeAudio(`../audio/${celebrateSound}`);

export const AudioManager = {
  playStep(success) {
    const pool = success ? yesClips : noClips;
    if (!pool.length) return;
    const clip = pool[Math.floor(Math.random() * pool.length)];
    // Restart from beginning
    try {
      clip.currentTime = 0;
      clip.play();
    } catch {
      // Ignore autoplay / user gesture issues
    }
  },

  playCelebrate() {
    try {
      celebrateClip.currentTime = 0;
      celebrateClip.play();
    } catch {
      // ignore
    }
  },
};

