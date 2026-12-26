"use client";
import { useEffect } from "react";

// Registra el ingreso una vez por sesión del navegador, también cuando la pantalla es pequeña y se ve el aviso.
export default function RegistroIngreso() {
  useEffect(() => {
    if (sessionStorage.getItem("ingreso-registrado")) return;
    sessionStorage.setItem("ingreso-registrado", "1");
    fetch("/api/ingreso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ancho: window.innerWidth, alto: window.innerHeight, ruta: location.pathname + location.search }),
    }).catch(() => sessionStorage.removeItem("ingreso-registrado"));
  }, []);
  return null;
}
