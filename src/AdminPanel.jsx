import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  UtensilsCrossed,
  ArrowLeft,
  Lock,
  RefreshCw,
  MessageCircle,
} from "lucide-react";

const CLAVE_ADMIN = import.meta.env.VITE_ADMIN_PIN || "adminsatorireservas2026";

function getHoyISO() {
  const hoy = new Date();
  const offset = hoy.getTimezoneOffset();
  const local = new Date(hoy.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

function limpiarTelefono(tel = "") {
  return String(tel).replace(/\D/g, "");
}

function armarMensajeWhatsApp(reserva, estado) {
  const nombre = reserva.cliente_nombre || "cliente";
  const personas = reserva.personas || "";
  const fecha = reserva.fecha || "";
  const hora = reserva.hora || "";

  if (estado === "confirmada") {
    return `Hola ${nombre}, gracias por elegir Satori.\n\nTe confirmamos tu reserva para ${personas} personas el ${fecha} a las ${hora}. Contamos con tu asistencia a la hora acordada; si necesitas ajustar algún detalle, avísanos con anticipación.\n\n¡Te esperamos!`;
  }

  if (estado === "cancelada") {
    return `Hola ${nombre}, te contactamos desde Satori.\n\nPor este medio te informamos que tu reserva para ${personas} personas el ${fecha} a las ${hora} queda cancelada.\n\nCuando desees programar una nueva visita, escríbenos por este canal y revisamos disponibilidad contigo.`;
  }

  return `Hola ${nombre}, te escribimos de Satori sobre tu reserva para ${personas} personas el ${fecha} a las ${hora}.`;
}

function crearUrlWhatsApp(reserva, estado) {
  const numero = limpiarTelefono(reserva.cliente_telefono);
  if (!numero) return "";
  const texto = armarMensajeWhatsApp(reserva, estado);
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function AdminPanel({ supabase, onVolverReservas }) {
  const [autorizado, setAutorizado] = useState(() => {
    return sessionStorage.getItem("satori_admin_ok") === "true";
  });
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  const [fechaFiltro, setFechaFiltro] = useState(getHoyISO);
  const [busqueda, setBusqueda] = useState("");
  const [reservas, setReservas] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [actualizandoId, setActualizandoId] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [avisoWhatsApp, setAvisoWhatsApp] = useState(null);

  async function cargarReservas(fecha) {
    if (!fecha) return;
    setCargando(true);
    setErrorMsg("");

    const { data, error } = await supabase
      .from("reservas")
      .select("*")
      .eq("restaurante", "satori")
      .eq("fecha", fecha)
      .order("hora", { ascending: true });

    setCargando(false);

    if (error) {
      setErrorMsg(
        "No se pudieron leer las reservas. Revisa las políticas RLS de lectura en Supabase."
      );
      return;
    }

    setReservas(data || []);
  }

  useEffect(() => {
    if (autorizado) {
      cargarReservas(fechaFiltro);
    }
  }, [autorizado, fechaFiltro]);

  function handleLogin(e) {
    e.preventDefault();
    if (pinInput.trim() === CLAVE_ADMIN) {
      sessionStorage.setItem("satori_admin_ok", "true");
      setAutorizado(true);
      setPinError("");
    } else {
      setPinError("Clave incorrecta.");
    }
  }

  async function cambiarEstado(reserva, nuevoEstado, abrirWhatsapp = false) {
    setActualizandoId(reserva.id);
    setErrorMsg("");

    const { error } = await supabase
      .from("reservas")
      .update({ estado: nuevoEstado })
      .eq("id", reserva.id);

    setActualizandoId(null);

    if (error) {
      setErrorMsg(
        "No se pudo actualizar el estado. Revisa las políticas RLS de actualización en Supabase."
      );
      return;
    }

    setReservas((prev) =>
      prev.map((item) =>
        item.id === reserva.id ? { ...item, estado: nuevoEstado } : item
      )
    );

    if (nuevoEstado === "confirmada" || nuevoEstado === "cancelada") {
      const url = crearUrlWhatsApp(reserva, nuevoEstado);
      setAvisoWhatsApp({
        cliente: reserva.cliente_nombre,
        estado: nuevoEstado,
        url,
      });

      if (abrirWhatsapp && url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    }
  }

  const reservasFiltradas = reservas.filter((r) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      (r.cliente_nombre || "").toLowerCase().includes(q) ||
      (r.cliente_telefono || "").toLowerCase().includes(q) ||
      (r.tematica || "").toLowerCase().includes(q)
    );
  });

  const totalPersonasActivas = reservasFiltradas
    .filter((r) => r.estado !== "cancelada")
    .reduce((acc, r) => acc + (Number(r.personas) || 0), 0);

  const totalConfirmadas = reservasFiltradas.filter(
    (r) => r.estado === "confirmada"
  ).length;

  const totalPendientes = reservasFiltradas.filter(
    (r) => (r.estado || "pendiente") === "pendiente"
  ).length;

  if (!autorizado) {
    return (
      <div className="min-h-screen bg-[#F5EFE6] text-[#181818] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-6 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#B8863B]" />
              <h1 className="text-lg font-bold">Panel Admin — Satori</h1>
            </div>
            <button
              type="button"
              onClick={onVolverReservas}
              className="text-xs font-semibold text-[#5C5449] hover:text-[#181818] inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Reservas
            </button>
          </div>

          <p className="text-xs text-[#6E655A]">
            Ingresa la clave de administración para revisar las mesas, preórdenes
            y enviar avisos por WhatsApp.
          </p>

          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              placeholder="Clave de acceso"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm focus:outline-none focus:border-[#B8863B]"
            />
            {pinError && (
              <p className="text-xs font-medium text-red-700">{pinError}</p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#181818] text-[#FAF6F0] font-bold text-sm hover:opacity-90 transition cursor-pointer"
            >
              Entrar al panel
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5EFE6] text-[#181818] px-3 py-6">
      <div className="w-full max-w-4xl mx-auto space-y-4">
        <header className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <img
              src="/logo-satori.jpeg"
              alt="Logo Satori"
              className="w-12 h-12 rounded-full object-cover border border-[#B8863B]/40"
            />
            <div>
              <h1 className="text-xl font-bold leading-tight">
                Panel de Reservas — Satori
              </h1>
              <p className="text-xs text-[#6E655A]">
                Gestión diaria de mesas, preórdenes y mensajes al cliente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => cargarReservas(fechaFiltro)}
              className="px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] hover:border-[#B8863B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              Actualizar
            </button>
            <button
              type="button"
              onClick={onVolverReservas}
              className="px-3.5 py-2 rounded-xl bg-[#181818] text-[#FAF6F0] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Vista cliente
            </button>
          </div>
        </header>

        {avisoWhatsApp && (
          <div className="bg-[#FCF9F4] border border-[#B8863B] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <p className="text-xs text-[#181818]">
              Estado de <strong>{avisoWhatsApp.cliente}</strong> actualizado a{" "}
              <strong className="capitalize">{avisoWhatsApp.estado}</strong>.
            </p>
            <div className="flex items-center gap-2">
              {avisoWhatsApp.url ? (
                <a
                  href={avisoWhatsApp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-[#25D366] text-[#181818] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Abrir WhatsApp ({avisoWhatsApp.estado})
                </a>
              ) : (
                <span className="text-xs text-red-700 font-medium">
                  Sin número válido de WhatsApp
                </span>
              )}
              <button
                type="button"
                onClick={() => setAvisoWhatsApp(null)}
                className="text-xs text-[#6E655A] hover:text-[#181818] px-2 py-1 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-2xl p-3.5">
            <p className="text-xs text-[#6E655A]">Reservas en lista</p>
            <p className="text-2xl font-bold mt-0.5">
              {reservasFiltradas.length}
            </p>
          </div>
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-2xl p-3.5">
            <p className="text-xs text-[#6E655A]">Personas (activas)</p>
            <p className="text-2xl font-bold mt-0.5">{totalPersonasActivas}</p>
          </div>
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-2xl p-3.5">
            <p className="text-xs text-[#6E655A]">Confirmadas</p>
            <p className="text-2xl font-bold text-[#2E5A3E] mt-0.5">
              {totalConfirmadas}
            </p>
          </div>
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-2xl p-3.5">
            <p className="text-xs text-[#6E655A]">Pendientes</p>
            <p className="text-2xl font-bold text-[#B8863B] mt-0.5">
              {totalPendientes}
            </p>
          </div>
        </section>

        <section className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 shadow-xs">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5449] mb-1">
              <Calendar className="w-3.5 h-3.5 text-[#B8863B]" />
              Fecha a consultar
            </label>
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm font-semibold focus:outline-none focus:border-[#B8863B]"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[#5C5449] mb-1">
              <Search className="w-3.5 h-3.5 text-[#B8863B]" />
              Buscar por nombre, teléfono u ocasión
            </label>
            <input
              type="text"
              placeholder="Ej. Ana, 300, Cumpleaños..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-sm focus:outline-none focus:border-[#B8863B]"
            />
          </div>
        </section>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-2xl p-3.5">
            {errorMsg}
          </div>
        )}

        {cargando ? (
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-8 text-center text-sm text-[#6E655A]">
            Cargando reservas del día...
          </div>
        ) : reservasFiltradas.length === 0 ? (
          <div className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-8 text-center text-sm text-[#6E655A]">
            No hay reservas registradas para esta fecha con ese filtro.
          </div>
        ) : (
          <div className="space-y-3">
            {reservasFiltradas.map((r) => {
              const estadoActual = r.estado || "pendiente";
              const tienePreorden =
                r.preorden_comida &&
                r.preorden_comida.agilizar &&
                r.preorden_comida.pedido_texto;

              return (
                <article
                  key={r.id}
                  className="bg-[#FCF9F4] border border-[#E6DCCB] rounded-3xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-[#EED9B0] text-[#181818] text-xs font-bold">
                        {r.hora}
                      </span>
                      <h2 className="text-base font-bold text-[#181818]">
                        {r.cliente_nombre}
                      </h2>
                      <span className="text-xs font-semibold text-[#5C5449]">
                        • {r.personas}{" "}
                        {Number(r.personas) === 1 ? "persona" : "personas"}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                          estadoActual === "confirmada"
                            ? "bg-[#E2EFE6] text-[#2E5A3E]"
                            : estadoActual === "cancelada"
                            ? "bg-red-100 text-red-700"
                            : "bg-[#F7EFE0] text-[#9A6B21]"
                        }`}
                      >
                        {estadoActual}
                      </span>
                    </div>

                    <p className="text-xs text-[#4A453E]">
                      <strong>WhatsApp:</strong> {r.cliente_telefono} •{" "}
                      <strong>Opción:</strong> {r.tematica}
                    </p>

                    {tienePreorden && (
                      <div className="mt-2 bg-[#FAF6F0] border border-[#E3D8C6] rounded-2xl p-3">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-[#181818]">
                          <UtensilsCrossed className="w-3.5 h-3.5 text-[#B8863B]" />
                          Comida preordenada
                        </p>
                        <p className="text-xs text-[#4A453E] whitespace-pre-line mt-1">
                          {r.preorden_comida.pedido_texto}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={actualizandoId === r.id}
                      onClick={() => cambiarEstado(r, "confirmada", true)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-[#2E5A3E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirmar
                    </button>

                    <button
                      type="button"
                      disabled={actualizandoId === r.id}
                      onClick={() => cambiarEstado(r, "pendiente", false)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-[#FAF6F0] border border-[#D8CCB8] text-[#181818] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[#B8863B] disabled:opacity-50 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#B8863B]" />
                      Pendiente
                    </button>

                    <button
                      type="button"
                      disabled={actualizandoId === r.id}
                      onClick={() => cambiarEstado(r, "cancelada", true)}
                      className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancelar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}