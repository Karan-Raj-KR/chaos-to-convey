import { afterEach, expect, it, vi } from "vitest";
import { startVoiceNote } from "@/components/voice-note";

function microphone() {
  const stopTrack = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("MediaRecorder", class {
    state = "inactive";
    mimeType = "audio/webm";
    onstop?: () => void;
    ondataavailable?: (event: { data: Blob }) => void;
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["voice sample"]) });
      this.onstop?.();
    }
  });
  return stopTrack;
}

afterEach(() => vi.unstubAllGlobals());

it("releases the microphone and discards audio when the user leaves the form", async () => {
  const release = microphone();
  const deliver = vi.fn();
  const lifetime = new AbortController();
  await startVoiceNote(lifetime.signal, deliver);
  lifetime.abort();
  expect(release).toHaveBeenCalledOnce();
  expect(deliver).not.toHaveBeenCalled();
});

it("releases a late microphone permission grant after leaving the form", async () => {
  const release = microphone();
  const lifetime = new AbortController();
  const capture = startVoiceNote(lifetime.signal, vi.fn());
  lifetime.abort();
  await expect(capture).rejects.toMatchObject({ name: "AbortError" });
  expect(release).toHaveBeenCalledOnce();
});

it("returns the audio exactly once when transcription is requested", async () => {
  const release = microphone();
  const deliver = vi.fn<(note: Blob | null) => void>();
  const finish = await startVoiceNote(new AbortController().signal, deliver);
  finish();
  finish();
  expect(deliver).toHaveBeenCalledOnce();
  expect(await deliver.mock.calls[0]?.[0]?.text()).toBe("voice sample");
  expect(release).toHaveBeenCalledOnce();
});
