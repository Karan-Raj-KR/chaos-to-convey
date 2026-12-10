"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Copy, LocateFixed, LockKeyhole,
  MapPin, MessageSquare, PackageCheck, Play, Radio, Send, Warehouse,
} from "lucide-react";
import { CHENNAI_LOCALITIES, exercise } from "@/lib/chennai";
import { VoiceIntakeControls } from "./VoiceIntakeControls";
import { requestData } from "./client-request";
import styles from "./CitizenIntake.module.css";

interface Receipt {
  reference: string;
  tracking: string;
  demoAccess: string | null;
  demo: boolean;
}

export function CitizenIntake({ demo = false }: { demo?: boolean }) {
  const [sosText, setSosText] = useState(demo ? exercise.sosText : "");
  const [languageHint, setLanguageHint] = useState<"ta" | "en" | "tanglish">(
    demo ? "ta" : "en",
  );
  const [landmark, setLandmark] = useState(demo ? exercise.landmark : "");
  const [pinLat, setPinLat] = useState(demo ? String(exercise.pin.lat) : "");
  const [pinLng, setPinLng] = useState(demo ? String(exercise.pin.lng) : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copyNote, setCopyNote] = useState("");
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (receipt) receiptHeading.current?.focus();
  }, [receipt]);

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Browser geolocation unavailable. Enter a landmark instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPinLat(pos.coords.latitude.toFixed(4));
        setPinLng(pos.coords.longitude.toFixed(4));
        setError(null);
      },
      () => {
        setError("Location permission skipped — landmark alone is enough.");
      },
      { timeout: 5000 },
    );
  };

  const submitHelp = async (asDemoExercise: boolean) => {
    setError(null);
    setSubmitting(true);
    try {
      let body: unknown;
      if (asDemoExercise) {
        body = { demo: true };
      } else {
        const latNum = pinLat.trim() ? Number(pinLat.trim()) : null;
        const lngNum = pinLng.trim() ? Number(pinLng.trim()) : null;
        const hasBothCoords =
          latNum !== null &&
          lngNum !== null &&
          Number.isFinite(latNum) &&
          Number.isFinite(lngNum);
        body = {
          sosText: sosText.trim(),
          languageHint,
          ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
          pin: hasBothCoords ? { lat: latNum, lng: lngNum } : null,
        };
      }

      const res = await requestData<Receipt>("/api/incidents", {
        method: "POST",
        body,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setReceipt(res.data);
      setCopyNote("");
    } finally {
      setSubmitting(false);
    }
  };

  const trackingUrl =
    receipt && typeof window !== "undefined"
      ? `${window.location.origin}/track/${receipt.tracking}`
      : receipt
        ? `/track/${receipt.tracking}`
        : "";

  const copyTrackingLink = async () => {
    if (!trackingUrl) return;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopyNote("Tracking link copied.");
    } catch {
      setCopyNote("Select the tracking link above to copy it manually.");
    }
  };

  return (
    <div className={styles.intake}>
      <header className={styles.intro}>
        <h1 id="request-help-heading">Request flood relief</h1>
        <p>Chennai flood response. Tell us what happened, where you are, and what supplies you need.</p>
      </header>

      <form
        className={styles.form}
        aria-labelledby="request-help-heading"
        onSubmit={(event) => {
          event.preventDefault();
          if (!submitting) void submitHelp(demo);
        }}
      >
        {demo && <p className={styles.hint}>Stage Demo sends the sample report and location shown below.</p>}
        <fieldset disabled={demo || submitting} aria-label="Report details" className={styles.reportFields}>
          <div className={styles.fieldHeading}>
            <label htmlFor="citizen-sos-input">What happened?</label>
            <div className={styles.languages} role="group" aria-label="SOS language">
              {([
                { id: "ta", label: "தமிழ்" },
                { id: "en", label: "English" },
                { id: "tanglish", label: "Tanglish" },
              ] as const).map((lang) => (
                <button
                  key={lang.id}
                  lang={lang.id === "tanglish" ? "ta-Latn" : lang.id}
                  type="button"
                  onClick={() => setLanguageHint(lang.id)}
                  aria-pressed={languageHint === lang.id}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.composer}>
            <textarea
              id="citizen-sos-input"
              required={!demo}
              maxLength={2000}
              lang={languageHint === "tanglish" ? "ta-Latn" : languageHint}
              aria-describedby="sos-length"
              rows={3}
              value={sosText}
              onChange={(event) => setSosText(event.target.value)}
              placeholder="e.g. Floodwater has entered our home. We need a rescue boat and two insulin packs."
            />
            <div className={styles.composerTools}>
              {!demo && <VoiceIntakeControls
                languageHint={languageHint}
                sosText={sosText}
                onTranscript={setSosText}
                onDetectedLanguage={setLanguageHint}
                onLandmarkHint={(hint) => {
                  if (!landmark.trim()) setLandmark(hint);
                }}
              />}
              <span id="sos-length" className={styles.counter}>{sosText.length}/2000 characters</span>
            </div>
          </div>

          <div className={styles.location}>
            <label htmlFor="citizen-landmark">Landmark or neighbourhood</label>
            <div className={styles.locationInput}>
              <MapPin size={17} aria-hidden="true" />
              <input
                id="citizen-landmark"
                type="text"
                maxLength={120}
                required={!demo && !pinLat.trim() && !pinLng.trim()}
                aria-describedby="location-hint"
                value={landmark}
                onChange={(event) => setLandmark(event.target.value)}
                placeholder="e.g. Velachery MRTS station"
              />
            </div>
            <p id="location-hint" className={styles.hint}>Enter a landmark or add both coordinates below. GPS is optional.</p>
            <div className={styles.presets}>
              {Object.values(CHENNAI_LOCALITIES).map((loc) => (
                <button
                  key={loc.name}
                  type="button"
                  aria-pressed={landmark === loc.name && pinLat === String(loc.point[0]) && pinLng === String(loc.point[1])}
                  onClick={() => {
                    setLandmark(loc.name);
                    setPinLat(String(loc.point[0]));
                    setPinLng(String(loc.point[1]));
                  }}
                >
                  {loc.name}
                </button>
              ))}
            </div>

            <details className={styles.coordinates}>
              <summary>
                <LocateFixed size={16} aria-hidden="true" />
                <span>{pinLat && pinLng ? "Location pin added" : "Add a location pin"}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <button type="button" onClick={handleUseLocation} className={styles.secondary}>
                Use my GPS location
              </button>
              <div className={styles.coordinateFields}>
                <label>
                  Latitude
                  <input
                    type="number" min={-90} max={90} step="any"
                    required={!demo && Boolean(pinLng.trim())}
                    inputMode="decimal"
                    value={pinLat}
                    onChange={(event) => setPinLat(event.target.value)}
                    placeholder="e.g. 12.98"
                  />
                </label>
                <label>
                  Longitude
                  <input
                    type="number" min={-180} max={180} step="any"
                    required={!demo && Boolean(pinLat.trim())}
                    inputMode="decimal"
                    value={pinLng}
                    onChange={(event) => setPinLng(event.target.value)}
                    placeholder="e.g. 80.22"
                  />
                </label>
              </div>
            </details>
          </div>

        </fieldset>

        {error ? <p role="alert" className={styles.error}>{error}</p> : null}

        <button type="submit" className={styles.primary} disabled={submitting}>
          <Send size={17} aria-hidden="true" />
          {submitting ? "Saving your request…" : demo ? "Send demo request" : "Send relief request"}
          <ArrowRight size={17} aria-hidden="true" />
        </button>
        <p className={styles.privacy}>
          <LockKeyhole size={13} aria-hidden="true" /> Private tracking link · No account required
        </p>
      </form>

      <aside className={styles.guide} aria-label="Relief area and request progress">
        {receipt ? (
          <section className={styles.receipt}>
            <div className={styles.receiptHeading}>
              <span><Check size={20} aria-hidden="true" /></span>
              <div>
                <h2 ref={receiptHeading} tabIndex={-1}>Request saved</h2>
                <p>{receipt.reference}{receipt.demo ? " · Stage Demo" : ""}</p>
              </div>
            </div>
            <p>Keep this link private. You can use it on any device to check your request.</p>
            <p className={styles.trackingUrl}>{trackingUrl}</p>
            <div className={styles.receiptActions}>
              <button type="button" onClick={copyTrackingLink} className={styles.secondary}>
                <Copy size={15} aria-hidden="true" /> Copy link
              </button>
              <Link href={`/track/${receipt.tracking}`} className={styles.secondary}>
                Open status tracker <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <p role="status">{copyNote}</p>
            {receipt.demoAccess ? (
              <Link
                href={`/coordinator?exercise=${encodeURIComponent(receipt.demoAccess)}`}
                className={styles.exerciseLink}
              >
                Open coordinator exercise <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ) : null}
          </section>
        ) : null}

        <figure className={styles.map}>
          <figcaption>
            <span>Relief area</span>
            <strong>Chennai</strong>
          </figcaption>
          <span className={styles.hubPin}><Warehouse size={15} aria-hidden="true" /> Guindy hub</span>
          <span className={styles.localityPin}><MapPin size={15} aria-hidden="true" /> Velachery</span>
          <small>Illustrated map</small>
        </figure>

        <section className={styles.steps}>
          <h2>What happens next</h2>
          <ol>
            <li>
              <span><MessageSquare size={17} aria-hidden="true" /></span>
              <div><h3>Get a private link</h3><p>Follow your request as soon as it’s saved.</p></div>
            </li>
            <li>
              <span><PackageCheck size={17} aria-hidden="true" /></span>
              <div><h3>Relief team reviews</h3><p>A coordinator checks road access and available supplies.</p></div>
            </li>
            <li>
              <span><Radio size={17} aria-hidden="true" /></span>
              <div><h3>Follow your delivery</h3><p>See when help is assigned, on the way, or delivered.</p></div>
            </li>
          </ol>
        </section>

        {!demo && <button
          type="button"
          onClick={() => void submitHelp(true)}
          disabled={submitting}
          className={styles.exercise}
        >
          <span><Play size={17} aria-hidden="true" /></span>
          <span><strong>Try the Velachery exercise</strong><small>Simulated flood relief walkthrough</small></span>
          <ArrowUpRight size={19} aria-hidden="true" />
        </button>}
      </aside>
    </div>
  );
}
