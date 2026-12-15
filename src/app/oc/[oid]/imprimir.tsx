"use client";
import { Printer } from "lucide-react";

export default function Imprimir() {
  return (
    <button className="btn" onClick={() => window.print()}>
      <Printer className="ico" /> Imprimir o guardar PDF
    </button>
  );
}
