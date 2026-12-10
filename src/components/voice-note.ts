// The returned callback is the user's explicit decision to transcribe the recording.
export async function startVoiceNote(signal: AbortSignal, onStop: (note: Blob | null) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => stream.getTracks().forEach((track) => track.stop());
  try {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let requested = false;
    const stop = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };
    recorder.ondataavailable = ({ data }) => {
      if (data.size) chunks.push(data);
    };
    recorder.onstop = () => {
      release();
      signal.removeEventListener("abort", stop);
      if (!signal.aborted) {
        onStop(requested ? new Blob(chunks, { type: recorder.mimeType || "audio/webm" }) : null);
      }
    };
    recorder.start();
    signal.addEventListener("abort", stop, { once: true });
    return () => {
      if (recorder.state === "inactive") return;
      requested = true;
      stop();
    };
  } catch (error) {
    release();
    throw error;
  }
}

export function audioDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Unreadable recording"));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
