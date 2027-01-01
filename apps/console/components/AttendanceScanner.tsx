"use client";

import { useRef, useState, type FormEvent } from "react";
import { recordAttendance } from "../lib/console/attendanceActions";
import { isStudentIdentifier } from "../lib/console/studentIdentifiers";

type BarcodeDetectorLike = {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
};

type BarcodeDetectorWindow = Window & {
  BarcodeDetector?: new (options: { formats: string[] }) => BarcodeDetectorLike;
};

export function AttendanceScanner({ classScheduleId }: { classScheduleId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");

  async function scan() {
    const Detector = (window as BarcodeDetectorWindow).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setMessage("QR camera unavailable; use manual student ID lookup");
      return;
    }
    const video = videoRef.current;
    if (!video) {
      setMessage("Camera preview is unavailable; use manual student ID lookup");
      return;
    }

    let stream: MediaStream | undefined;
    try {
      const detector = new Detector({ formats: ["qr_code"] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.srcObject = stream;
      await video.play();
      const result = await detector.detect(video);
      const raw = result[0]?.rawValue?.trim();
      if (!raw) {
        setMessage("No QR code detected; enter the student ID manually");
        return;
      }
      if (!isStudentIdentifier(raw)) {
        setMessage("QR code is not a valid student ID; use manual lookup");
        return;
      }
      const outcome = await recordAttendance(classScheduleId, raw, "scan");
      setMessage(outcome.ok ? "Attendance recorded" : outcome.error ?? "Attendance was not recorded");
    } catch (error) {
      if (
        error instanceof DOMException
        && (error.name === "NotAllowedError" || error.name === "SecurityError")
      ) {
        setMessage("Camera permission was denied; enter the student ID manually");
      } else if (error instanceof Error) {
        setMessage(`QR scan failed: ${error.message}. Use manual student ID lookup`);
      } else {
        setMessage("QR scan failed. Use manual student ID lookup");
      }
    } finally {
      stream?.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const outcome = await recordAttendance(classScheduleId, manual, "manual");
    setMessage(outcome.ok ? "Attendance recorded" : outcome.error ?? "Attendance was not recorded");
  }

  return (
    <section>
      <h2>QR attendance</h2>
      <video ref={videoRef} style={{ width: "320px" }} />
      <button type="button" onClick={scan}>Start QR scan</button>
      <form onSubmit={submit}>
        <input value={manual} onChange={event => setManual(event.target.value)} required placeholder="Student roll or registration number" />
        <button type="submit">Manual lookup</button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
