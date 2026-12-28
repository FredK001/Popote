"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { readScreenshots } from "@/lib/ocr";
import { screenText } from "@/lib/recipes/screenshot-text";
import { t } from "@/messages";

const a = t.add;
const MAX_SCREENS = 5;

/** Picks screenshots and reads their text on the device. `onText` says whether it was usable. */
export function ScreenshotButton({ onText }: { onText: (text: string) => boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function read(files: File[]) {
    setFailed(false);
    setReading(true);
    let usable = false;
    try {
      usable = onText(screenText(await readScreenshots(files)));
    } catch {
      // Unreadable picture, or the reader could not be loaded.
    }
    setReading(false);
    setFailed(!usable);
  }

  return (
    <div className="space-y-2">
      <Button icon="camera" variant="secondary" block disabled={reading} onClick={() => input.current?.click()}>
        {reading ? a.readingScreens : a.readScreens}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        aria-label={a.readScreens}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])].slice(0, MAX_SCREENS);
          e.target.value = "";
          if (files.length > 0) void read(files);
        }}
      />
      <p role="status" className="text-small">
        {failed ? (
          <span className="flex items-start gap-2 text-left font-semibold">
            <Icon name="alert" size={18} />
            {a.screensFailed}
          </span>
        ) : (
          a.screensPrivate
        )}
      </p>
    </div>
  );
}
