"use client";

import { Loader2, Upload } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useActionState } from "react";

import { DoneMark, useDone, type Ran } from "@/components/app/done-mark";
import { reach } from "@/components/app/reach";
import { DIRECT_UPLOAD_MAX_BYTES, UPLOAD_MAX_BYTES, uploadTooLarge } from "@/lib/reach";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type State = Ran<{ error: string | null }>;

/** A file too large to go through the app goes from the browser straight to the person's own Drive, then the app reads it there. */
export type DirectUpload = {
  start: (file: { name: string; type: string; size: number }) => Promise<{ url: string } | { error: string }>;
  finish: (fileId: string) => Promise<{ error: string | null }>;
};

/** Sends one file to the upload its Drive opened, then asks the app to read it; a failure is a sentence. */
async function sendDirect(file: File, direct: DirectUpload): Promise<{ error: string | null }> {
  const opened = await direct.start({ name: file.name, type: file.type, size: file.size });
  if ("error" in opened) return { error: opened.error };
  let res: Response;
  try {
    res = await fetch(opened.url, { method: "PUT", body: file });
  } catch {
    return { error: "Your Google Drive could not be reached for the upload. Try again in a moment." };
  }
  if (!res.ok) return { error: "Your Google Drive did not take the upload. Try again in a moment." };
  const id = ((await res.json().catch(() => ({}))) as { id?: unknown }).id;
  if (typeof id !== "string") return { error: "Your Google Drive took the file but did not say where. Try again." };
  return direct.finish(id);
}

/** A picker answered this fast was never shown: something in the browser (a tab an automation drives) closed it before a person could. */
const PICKER_CLOSED_MS = 300;

/**
 * One button that picks a file and sends it: no separate Choose file, no
 * "No file chosen" sitting there. While it reads, the button names the file;
 * when it is done, a check says so; an error stays beside it.
 *
 * The button is the file input's own label, so the browser opens its picker
 * from the press itself, with no script in between (Hamza, 3 Dec 2026: the
 * thesis page's buttons opened nothing). With `drop` the file can also be
 * dragged onto it, which needs no picker at all; a picker the browser shut
 * before anyone saw it is said in words.
 */
export function FileAction({
  action,
  name,
  accept,
  label,
  pendingLabel = "Reading",
  doneLabel,
  doneHref,
  note,
  multiple = false,
  variant = "secondary",
  extra,
  direct,
  drop = false,
}: {
  action: (prev: { error: string | null }, form: FormData) => Promise<{ error: string | null }>;
  name: string;
  accept: string;
  label: string;
  pendingLabel?: string;
  doneLabel?: string;
  doneHref?: string;
  /** Shown under the button while it reads. */
  note?: string;
  multiple?: boolean;
  variant?: "primary" | "secondary";
  /** Hidden fields or a choice that go with the file. */
  extra?: React.ReactNode;
  /** One file over what the app takes goes to the person's own Drive instead (`DIRECT_UPLOAD_MAX_BYTES`). */
  direct?: DirectUpload;
  /** The file can be dragged onto the button's box as well as picked. */
  drop?: boolean;
}) {
  const router = useRouter();
  const form = React.useRef<HTMLFormElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const pressedAt = React.useRef(0);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [tooBig, setTooBig] = React.useState<string | null>(null);
  const [shut, setShut] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [state, run, pending] = useActionState<State, FormData>(async (prev, data) => {
    const file = data.get(name);
    if (direct && file instanceof File && file.size > UPLOAD_MAX_BYTES) return { ...(await reach(() => sendDirect(file, direct))), ran: Date.now() };
    return { ...(await reach(() => action(prev, data))), ran: Date.now() };
  }, { error: null });
  const done = useDone(state, 3200, doneHref ? () => router.push(doneHref as Route) : undefined);

  // A picker shut within a blink of the press was shut by the browser, not by the person.
  React.useEffect(() => {
    const el = input.current;
    if (!el) return;
    const onCancel = () => setShut(Date.now() - pressedAt.current < PICKER_CLOSED_MS);
    el.addEventListener("cancel", onCancel);
    return () => el.removeEventListener("cancel", onCancel);
  }, []);

  /** Checks the files and sends them; true when they went. */
  const send = (files: FileList): boolean => {
    if (!files.length) return false;
    const big = uploadTooLarge(Array.from(files, (f) => f.size), direct && files.length === 1 ? DIRECT_UPLOAD_MAX_BYTES : UPLOAD_MAX_BYTES);
    setTooBig(big);
    setShut(false);
    if (big) return false;
    setPicked(files.length === 1 ? files[0].name : `${files.length} files`);
    form.current?.requestSubmit();
    return true;
  };

  const dropProps = drop
    ? {
        onDragOver: (e: React.DragEvent) => {
          if (pending || !Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setOver(true);
        },
        onDragLeave: (e: React.DragEvent) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        },
        onDrop: (e: React.DragEvent) => {
          setOver(false);
          if (pending || !input.current || !e.dataTransfer.files.length) return;
          e.preventDefault();
          const chosen = new DataTransfer();
          for (const f of multiple ? Array.from(e.dataTransfer.files) : [e.dataTransfer.files[0]]) chosen.items.add(f);
          input.current.files = chosen.files;
          if (!send(chosen.files)) input.current.value = "";
        },
      }
    : {};

  return (
    <form
      ref={form}
      action={run}
      {...dropProps}
      className={cn(
        "inline-flex flex-wrap items-center gap-x-3 gap-y-1 align-middle",
        drop && "w-full rounded-control border border-dashed border-hairline px-3 py-3 transition-colors duration-[var(--dur-1)]",
        drop && over && "border-accent-text bg-accent-subtle",
      )}
    >
      {extra}
      <label
        aria-disabled={pending || undefined}
        className={cn(
          buttonStyles({ variant, size: "sm" }),
          "cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent-text)]",
          pending && "pointer-events-none opacity-40",
        )}
        onClick={() => {
          pressedAt.current = Date.now();
        }}
      >
        <input
          ref={input}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={pending}
          className="sr-only"
          onChange={(e) => {
            if (!send(e.currentTarget.files ?? new DataTransfer().files)) e.currentTarget.value = "";
          }}
        />
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
        {pending ? `${pendingLabel} ${picked ?? ""}`.trim() : label}
      </label>
      {drop && !pending ? <span className="text-footnote text-text-tertiary">or drop {multiple ? "the files" : "the file"} here</span> : null}
      {done ? <DoneMark label={doneLabel ?? `${picked ?? "File"} read`} /> : null}
      {pending && note ? <p className="w-full text-footnote text-text-secondary">{note}</p> : null}
      {shut && !pending ? <p className="w-full text-footnote text-warn">The file picker did not open in this window. A browser tab that Claude or another tool is controlling cannot open one: open this page in another tab or window{drop ? ", or drag the file onto this box" : ""}.</p> : null}
      {tooBig ?? state.error ? <p className="w-full text-footnote text-danger">{tooBig ?? state.error}</p> : null}
    </form>
  );
}
