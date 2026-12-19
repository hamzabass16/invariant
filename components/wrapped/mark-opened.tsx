"use client";

import * as React from "react";

import { markRecapOpenedAction } from "@/app/(app)/recap/actions";
import { quietly } from "@/components/app/reach";

/** Marks the year's Recap opened once the page is on screen, so the Dashboard card and the notice for it go. Draws nothing. */
export function MarkRecapOpened({ year, opened }: { year: number; opened: boolean }) {
  React.useEffect(() => {
    if (!opened) void quietly(() => markRecapOpenedAction(year));
  }, [year, opened]);
  return null;
}
