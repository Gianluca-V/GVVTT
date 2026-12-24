export const SOUND_FILES = ".mp3,.ogg,.wav,.m4a,audio/mpeg,audio/ogg,audio/wav,audio/mp4";

/** Seconds that a file lasts, or nothing when this browser cannot play it. */
export async function lengthOf(file: File): Promise<number | undefined> {
  const url = URL.createObjectURL(file);
  try {
    const seconds = await new Promise<number>((resolve) => {
      const audio = new Audio();
      audio.preload = "metadata";
      audio.addEventListener("loadedmetadata", () => resolve(audio.duration));
      audio.addEventListener("error", () => resolve(Number.NaN));
      audio.src = url;
    });
    if (Number.isFinite(seconds) && seconds > 0) return seconds;
  } finally {
    URL.revokeObjectURL(url);
  }
  // Some files do not say how long they are until they are read whole.
  const context = new AudioContext();
  try {
    return (await context.decodeAudioData(await file.arrayBuffer())).duration || undefined;
  } catch {
    return undefined;
  } finally {
    void context.close();
  }
}

/** The name of a file as a title: without its extension or its underscores. */
export const titleOf = (file: File): string =>
  file.name.replace(/\.\w+$/, "").replaceAll(/[_]+/g, " ").trim().slice(0, 120) || file.name;
