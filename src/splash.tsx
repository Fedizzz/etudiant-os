import React, { useEffect, useState } from "react";
import { Mascot } from "./decor.tsx";

export function Splash({ text }: { text: string }) {
  // Si l'attente se prolonge, on propose de sortir de l'impasse au lieu de rester sur un écran de chargement.
  const [slow, setSlow] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSlow(true), 12000); return () => window.clearTimeout(id); }, []);
  return <div id="boot" role="status" aria-live="polite"><div className="boot-kardo"><Mascot alt="" /><i aria-hidden /><span style={{ marginTop: 8 }}>{text}</span></div>{slow && <span style={{ display: "block", marginTop: 14 }}>Ça prend plus de temps que prévu. <button type="button" onClick={() => location.reload()} style={{ textDecoration: "underline", font: "inherit", color: "inherit" }}>Recharger la page</button></span>}</div>;
}
