import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  CheckCircle2,
  Users,
  Sparkles,
  Calendar,
  Clock,
  Phone,
  User,
  UtensilsCrossed,
  ExternalLink,
  FileText,
} from "lucide-react";
import AdminPanel from "./AdminPanel";

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const ATAJOS_PERSONAS = [2, 4, 6, 8];

const TEMATICAS = [
  { id: "Mesa General", label: "Mesa General", desc: "Ambiente tranquilo" },
  { id: "Cena Romántica", label: "Cena Romántica", desc: "Luz cálida y detalle" },
  { id: "Cumpleaños", label: "Cumpleaños", desc: "Celebración especial" },
  { id: "Aniversario", label: "Aniversario", desc: "Momento en pareja" },
  { id: "Reunión / Negocios", label: "Reunión", desc: "Charla o trabajo" },
  { id: "Otro", label: "Otro", desc: "Escribe tu ocasión" },
];

const HORARIOS = [
  "12:30 PM",
  "01:00 PM",
  "01:30 PM",
  "02:00 PM",
  "02:30 PM",
  "03:00 PM",
  "03:30 PM",
  "04:00 PM",
  "04:30 PM",
  "05:00 PM",
  "05:30 PM",
  "06:00 PM",
  "06:30 PM",
  "07:00 PM",
  "07:30 PM",
  "08:00 PM",
];

// Pon aquí tu archivo PDF dentro de la carpeta public/ (ej. public/menu-satori.pdf)
const URL_MENU_PDF = "/menu-satori.pdf";

function getProximosDias(cantidad = 15) {
  const dias = [];
  const nombresDia = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  for (let i = 0; i < cantidad; i++) {
    const fechaObj = new Date();
    fechaObj.setDate(fechaObj.getDate() + i);
    const iso = fechaObj.toISOString().split("T")[0];
    let etiquetaSuperior = nombresDia[fechaObj.getDay()];
    const etiquetaInferior = String(fechaObj.getDate()).padStart(2, "0");

    if (i === 0) {
      etiquetaSuperior = "Hoy";
    } else if (i === 1) {
      etiquetaSuperior = "Mañana";
    }

    dias.push({
      iso,
      etiquetaSuperior,
      etiquetaInferior,
      textoCorto:
        i === 0
          ? "Hoy"
          : i === 1
          ? "Mañana"
          : `${nombresDia[fechaObj.getDay()]} ${fechaObj.getDate()}`,
    });
  }
  return dias;
}

export default function App() {
  const [esVistaAdmin, setEsVistaAdmin] = useState(
    () => window.location.hash === "#admin"
  );

  useEffect(() => {
    const manejarHash = () => {
      setEsVistaAdmin(window.location.hash === "#admin");
    };
    window.addEventListener("hashchange", manejarHash);
    return () => window.removeEventListener("hashchange", manejarHash);
  }, []);

  const dias = getProximosDias(15);

  const [personas, setPersonas] = useState("2");
  const [tematica, setTematica] = useState("Cena Romántica");
  const [tematicaOtro, setTematicaOtro] = useState("");

  const [usarOtraFecha, setUsarOtraFecha] = useState(false);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(dias[0].iso);
  const [fechaExactaInput, setFechaExactaInput] = useState(
    dias[dias.length - 1].iso
  );

  const [horaSeleccionada, setHoraSeleccionada] = useState("12:30 PM");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");

  // Agilizar comida con PDF del menú
  const [agilizarComida, setAgilizarComida] = useState(false);
  const [detallePedidoTexto, setDetallePedidoTexto] = useState("");

  const [horasOcupadas, setHorasOcupadas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [reservaCreada, setReservaCreada] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const cantidadPersonas = Number(personas);
  const tematicaFinal = tematica === "Otro" ? tematicaOtro.trim() : tematica;
  const fechaEfectiva = usarOtraFecha ? fechaExactaInput : fechaSeleccionada;

  useEffect(() => {
    if (!fechaEfectiva) return;
    async function cargarOcupacion() {
      const { data, error } = await supabase
        .from("reservas")
        .select("hora")
        .eq("restaurante", "satori")
        .eq("fecha", fechaEfectiva)
        .neq("estado", "cancelada");

      if (!error && data) {
        const ocupadas = data.map((r) => r.hora);
        setHorasOcupadas(ocupadas);
        if (ocupadas.includes(horaSeleccionada)) {
          const libre = HORARIOS.find((h) => !ocupadas.includes(h));
          setHoraSeleccionada(libre || "");
        }
      }
    }
    cargarOcupacion();
  }, [fechaEfectiva]);

  if (esVistaAdmin) {
    return (
      <AdminPanel
        supabase={supabase}
        onVolverReservas={() => {
          window.location.hash = "";
          setEsVistaAdmin(false);
        }}
      />
    );
  }

  const diaEnLista = dias.find((d) => d.iso === fechaSeleccionada);
  const etiquetaFechaResumen = usarOtraFecha
    ? fechaExactaInput || "Otra fecha"
    : diaEnLista?.textoCorto || fechaSeleccionada;

  async function manejarReserva(e) {
    e.preventDefault();
    setErrorMsg("");

    if (
      !nombre.trim() ||
      !telefono.trim() ||
      !horaSeleccionada ||
      !tematicaFinal ||
      !fechaEfectiva ||
      !cantidadPersonas ||
      cantidadPersonas < 1
    ) {
      setErrorMsg(
        "Completa nombre, WhatsApp, cantidad de personas, fecha, hora y opción de reserva."
      );
      return;
    }

    if (agilizarComida && !detallePedidoTexto.trim()) {
      setErrorMsg(
        "Revisa el PDF del menú y escribe qué platos deseas pedir para agilizar tu comida."
      );
      return;
    }

    const resumenPedido = agilizarComida
      ? {
          agilizar: true,
          pedido_texto: detallePedidoTexto.trim(),
        }
      : { agilizar: false, pedido_texto: "" };

    setCargando(true);
    const { data, error } = await supabase
      .from("reservas")
      .insert([
        {
          restaurante: "satori",
          personas: cantidadPersonas,
          tematica: tematicaFinal,
          fecha: fechaEfectiva,
          hora: horaSeleccionada,
          cliente_nombre: nombre.trim(),
          cliente_telefono: telefono.trim(),
          estado: "pendiente",
          preorden_comida: resumenPedido,
        },
      ])
      .select()
      .single();

    setCargando(false);

    if (error) {
      setErrorMsg(
        "No se pudo guardar la reserva. Si aún no creaste la columna 'preorden_comida' en Supabase, avísame para darte el SQL."
      );
      return;
    }

    setReservaCreada(data);
  }

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#181818] flex justify-center px-3 py-6">
      <div className="w-full max-w-md space-y-4">
        {/* Cabecera */}
        <header className="flex flex-col items-center text-center pt-1 pb-2">
          <img
            src="/logo-satori.jpeg"
            alt="Logo Satori"
            className="w-24 h-24 rounded-full object-cover border-2 border-[#B8863B]/40 shadow-sm mb-2"
          />
          <h1 className="text-2xl font-bold tracking-tight text-[#181818]">
            Satori
          </h1>
          <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5A3E] bg-[#EAE2D3] px-3 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-[#2E5A3E]" />
            Abierto • Reservas disponibles
          </span>
        </header>

        {reservaCreada ? (
          <div className="bg-[#FCF9F4] border border-[#C59344]/50 rounded-3xl p-6 text-center space-y-4 shadow-sm">
            <CheckCircle2 className="w-14 h-14 text-[#B8863B] mx-auto" />
            <h2 className="text-xl font-bold">¡Solicitud registrada!</h2>
            <p className="text-sm text-[#4A453E]">
              Hola <strong>{reservaCreada.cliente_nombre}</strong>, tu mesa en{" "}
              <strong>Satori</strong> quedó apartada. El día de tu reserva te
              enviaremos a WhatsApp el enlace para confirmar asistencia.
            </p>
            <div className="bg-[#F5EFE6] rounded-2xl p-4 text-sm space-y-1 text-left border border-[#E3D8C6]">
              <p>
                <strong>Personas:</strong> {reservaCreada.personas}
              </p>
              <p>
                <strong>Opción:</strong> {reservaCreada.tematica}
              </p>
              <p>
                <strong>Fecha y hora:</strong> {reservaCreada.fecha} •{" "}
                {reservaCreada.hora}
              </p>
              <p>
                <strong>Estado:</strong> {reservaCreada.estado}
              </p>
              {agilizarComida && detallePedidoTexto.trim() && (
                <div className="pt-2 mt-2 border-t border-[#E3D8C6]">
                  <p>
                    <strong>Comida adelantada:</strong>
                  </p>
                  <p className="text-xs text-[#4A453E] whitespace-pre-line mt-0.5">
                    {detallePedidoTexto.trim()}
                  </p>
                </div>
              )}
            </div>
            <button
              onClick={() => {
                setReservaCreada(null);
                setNombre("");
                setTelefono("");
                setTematicaOtro("");
                setPersonas("2");
                setUsarOtraFecha(false);
                setAgilizarComida(false);
                setDetallePedidoTexto("");
              }}
              className="w-full py-3 rounded-2xl bg-[#181818] text-[#FAF6F0] font-semibold text-sm hover:opacity-90 transition cursor-pointer"
            >
              Hacer otra reserva
            </button>
          </div>
        ) : (
          <form onSubmit={manejarReserva} className="space-y-4 pb-32">
            {/* Bloque 1: Personas y Opciones de Reserva */}
            <section className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 space-y-4 shadow-xs">
              <h2 className="text-base font-bold text-[#181818]">Tu Reserva</h2>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5449] mb-2">
                  <Users className="w-3.5 h-3.5 text-[#B8863B]" />
                  Cantidad de personas
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  placeholder="Escribe la cantidad exacta (ej. 7)"
                  value={personas}
                  onChange={(e) => setPersonas(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm font-semibold text-[#181818] focus:outline-none focus:border-[#B8863B]"
                />
                <div className="flex gap-1.5 mt-2">
                  {ATAJOS_PERSONAS.map((num) => (
                    <button
                      type="button"
                      key={num}
                      onClick={() => setPersonas(String(num))}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        cantidadPersonas === num
                          ? "bg-[#181818] text-[#FAF6F0] border-[#181818]"
                          : "bg-[#FAF6F0] text-[#181818] border-[#D8CCB8] hover:border-[#B8863B]"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5449] mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#B8863B]" />
                  Tipo de reserva / ocasión
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {TEMATICAS.map((item) => {
                    const seleccionada = tematica === item.id;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setTematica(item.id)}
                        className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          seleccionada
                            ? "bg-[#F7EFE0] border-2 border-[#B8863B] text-[#181818]"
                            : "bg-[#FAF6F0] border-[#E2D7C5] text-[#3A352F] hover:border-[#C59344]/60"
                        }`}
                      >
                        <span className="text-xs font-bold leading-tight">
                          {item.label}
                        </span>
                        <span className="text-[10px] text-[#6E655A] leading-tight">
                          {item.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {tematica === "Otro" && (
                  <div className="mt-2.5">
                    <input
                      type="text"
                      placeholder="Escribe cuál es la ocasión o reserva..."
                      value={tematicaOtro}
                      onChange={(e) => setTematicaOtro(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#B8863B] text-sm text-[#181818] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Bloque 2: Fecha y Hora */}
            <section className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-base font-bold text-[#181818]">
                  <Calendar className="w-4 h-4 text-[#B8863B]" />
                  Fecha (15 días o personalizada)
                </h2>
                <span className="text-[11px] text-[#6E655A]">Desliza →</span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {dias.map((d) => {
                  const activa = !usarOtraFecha && fechaSeleccionada === d.iso;
                  return (
                    <button
                      type="button"
                      key={d.iso}
                      onClick={() => {
                        setUsarOtraFecha(false);
                        setFechaSeleccionada(d.iso);
                      }}
                      className={`min-w-[60px] py-2 px-2 rounded-2xl transition flex flex-col items-center justify-center shrink-0 cursor-pointer ${
                        activa
                          ? "bg-[#C89B4B] text-[#181818] font-bold shadow-xs"
                          : "bg-[#FAF6F0] text-[#4A453E] border border-[#E6DCCB] hover:bg-[#EFE7DA]"
                      }`}
                    >
                      <span className="text-xs">{d.etiquetaSuperior}</span>
                      <span className="text-sm font-bold leading-tight">
                        {d.etiquetaInferior}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setUsarOtraFecha(true)}
                  className={`min-w-[84px] py-2 px-2.5 rounded-2xl transition flex flex-col items-center justify-center shrink-0 cursor-pointer ${
                    usarOtraFecha
                      ? "bg-[#C89B4B] text-[#181818] font-bold shadow-xs"
                      : "bg-[#FAF6F0] text-[#181818] border border-dashed border-[#B8863B] hover:bg-[#F7EFE0]"
                  }`}
                >
                  <span className="text-xs font-bold">Otra fecha</span>
                  <span className="text-[10px] leading-tight">Elegir día</span>
                </button>
              </div>

              {usarOtraFecha && (
                <div className="pt-1">
                  <label className="block text-xs font-semibold text-[#5C5449] mb-1">
                    Selecciona la fecha exacta
                  </label>
                  <input
                    type="date"
                    value={fechaExactaInput}
                    onChange={(e) => setFechaExactaInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#B8863B] text-sm text-[#181818] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5449] mb-2">
                  <Clock className="w-3.5 h-3.5 text-[#B8863B]" />
                  Horarios cada 30 min (12:30 PM – 8:00 PM)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {HORARIOS.map((hora) => {
                    const ocupada = horasOcupadas.includes(hora);
                    const seleccionada = horaSeleccionada === hora && !ocupada;
                    return (
                      <button
                        type="button"
                        key={hora}
                        disabled={ocupada}
                        onClick={() => setHoraSeleccionada(hora)}
                        className={`py-2.5 px-2 rounded-full text-xs font-semibold border transition ${
                          ocupada
                            ? "bg-[#EFEAE2] text-[#A39B8F] border-transparent cursor-not-allowed flex flex-col items-center leading-tight"
                            : seleccionada
                            ? "bg-[#EED9B0] border-[#B8863B] text-[#181818] cursor-pointer"
                            : "bg-[#FAF6F0] border-[#D8CCB8] text-[#181818] hover:border-[#B8863B] cursor-pointer"
                        }`}
                      >
                        <span>{hora}</span>
                        {ocupada && (
                          <span className="text-[10px] font-normal">
                            No disponible
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Bloque 3: Agilizar comida con PDF del menú */}
            <section className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 space-y-3 shadow-xs">
              <div>
                <h2 className="flex items-center gap-1.5 text-base font-bold text-[#181818]">
                  <UtensilsCrossed className="w-4 h-4 text-[#B8863B]" />
                  ¿Deseas agilizar tu comida?
                </h2>
                <p className="text-xs text-[#6E655A]">
                  Abre el PDF de la carta y cuéntanos qué deseas pedir antes de
                  llegar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAgilizarComida(false)}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                    !agilizarComida
                      ? "bg-[#181818] text-[#FAF6F0] border-[#181818]"
                      : "bg-[#FAF6F0] text-[#181818] border-[#D8CCB8] hover:border-[#B8863B]"
                  }`}
                >
                  No, pediré allá
                </button>
                <button
                  type="button"
                  onClick={() => setAgilizarComida(true)}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                    agilizarComida
                      ? "bg-[#C89B4B] text-[#181818] border-[#B8863B]"
                      : "bg-[#FAF6F0] text-[#181818] border-[#D8CCB8] hover:border-[#B8863B]"
                  }`}
                >
                  Sí, ver menú PDF
                </button>
              </div>

              {agilizarComida && (
                <div className="pt-2 space-y-3 border-t border-[#E6DCCB]">
                  <div className="bg-[#FAF6F0] border border-[#D8CCB8] rounded-2xl p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#F7EFE0] border border-[#B8863B]/40 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-[#B8863B]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#181818] truncate">
                          Carta Satori (PDF)
                        </p>
                        <p className="text-[11px] text-[#6E655A] truncate">
                          Ábrela para revisar platos y precios
                        </p>
                      </div>
                    </div>

                    <a
                      href={URL_MENU_PDF}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#181818] text-[#FAF6F0] text-xs font-semibold hover:opacity-90 transition"
                    >
                      Ver PDF
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5C5449] mb-1">
                      Escribe los platos que deseas pedir
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Ej. 2 rolls de salmón, 1 ramen, 2 bebidas sin azúcar..."
                      value={detallePedidoTexto}
                      onChange={(e) => setDetallePedidoTexto(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#B8863B] text-xs text-[#181818] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* Bloque 4: Datos del cliente */}
            <section className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 space-y-3 shadow-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#5C5449] mb-1">
                    <User className="w-3.5 h-3.5 text-[#B8863B]" />
                    Tu nombre
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Ana Gómez"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm text-[#181818] focus:outline-none focus:border-[#B8863B]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-[#5C5449] mb-1">
                    <Phone className="w-3.5 h-3.5 text-[#B8863B]" />
                    Número de WhatsApp
                  </label>
                  <input
                    type="tel"
                    placeholder="Ej. 573001234567"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm text-[#181818] focus:outline-none focus:border-[#B8863B]"
                  />
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </section>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  window.location.hash = "admin";
                  setEsVistaAdmin(true);
                }}
                className="text-[11px] text-[#7A7165] underline hover:text-[#181818] cursor-pointer"
              >
                Acceso administrador
              </button>
            </div>

            {/* Barra inferior fija de resumen + botón */}
            <div className="fixed bottom-0 left-0 right-0 bg-[#FAF6F0]/95 backdrop-blur border-t border-[#E2D7C5] px-3 py-3 flex justify-center">
              <div className="w-full max-w-md space-y-2">
                <p className="text-xs text-center text-[#5C5449] truncate">
                  <strong>{cantidadPersonas || "--"} pers.</strong> •{" "}
                  <strong>{tematicaFinal || "Otro"}</strong> •{" "}
                  <strong>
                    {etiquetaFechaResumen}, {horaSeleccionada || "--:--"}
                  </strong>
                  {agilizarComida ? " • Con preorden" : ""}
                </p>
                <button
                  type="submit"
                  disabled={cargando}
                  className="w-full py-3 rounded-full bg-[#C89B4B] hover:bg-[#B8863B] disabled:opacity-60 text-[#181818] font-bold text-sm shadow-sm transition cursor-pointer"
                >
                  {cargando ? "Guardando..." : "Confirmar Reserva"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}