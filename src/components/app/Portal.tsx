"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/** Draws at the top of the page, above the header and tab bar, wherever it is used. */
export default function Portal({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
