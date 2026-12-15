// Logo de Gaspar en blanco, para fondos morados u oscuros.
export default function Marca({ alto = 28 }: { alto?: number }) {
  return <img src="/gaspar-logo-blanco.png" alt="Gaspar" style={{ height: alto, width: "auto", maxWidth: "none", alignSelf: "flex-start", flexShrink: 0 }} />;
}
