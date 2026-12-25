"use client";
import { MAX_TYPED } from "@/lib/config";

/** For anyone who can't speak right now, or whose microphone is blocked. */
export function TypeForm({ label, onSend, onCancel }: { label: string; onSend: (text: string) => void; onCancel: () => void }) {
  return (
    <form
      className="arrive"
      onSubmit={(e) => {
        e.preventDefault();
        const text = String(new FormData(e.currentTarget).get("text")).trim();
        if (text) onSend(text);
      }}
    >
      <label className="block font-bold">
        {label}
        <textarea
          name="text"
          rows={3}
          required
          autoFocus
          maxLength={MAX_TYPED}
          className="field mt-1 font-normal"
          onKeyDown={(e) => {
            // Enter also picks a word on Indian keyboards, which mustn't send a half-written answer.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
        />
      </label>
      <div className="mt-2 flex gap-2">
        <button className="btn btn-main">Send</button>
        <button type="button" className="btn btn-plain" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
