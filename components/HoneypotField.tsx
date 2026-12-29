import type { Ref } from "react";
import { HONEYPOT_FIELD } from "@/lib/contact-guard";

// Off-screen field that people never see or reach with the keyboard. Bots that
// fill in every field fill this one too, and the server then drops the message.
export default function HoneypotField({ ref }: { ref: Ref<HTMLInputElement> }) {
  return (
    <div
      aria-hidden="true"
      style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}
    >
      <label>
        Leave this field empty
        <input ref={ref} type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
