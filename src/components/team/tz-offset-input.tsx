"use client";

import { useEffect, useState } from "react";

/** Sends the browser's UTC offset with a datetime-local field, so the server
 * stores the moment the person actually picked. */
export function TzOffsetInput() {
  const [offset, setOffset] = useState("0");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOffset(String(new Date().getTimezoneOffset()));
  }, []);
  return <input type="hidden" name="tzOffset" value={offset} />;
}
