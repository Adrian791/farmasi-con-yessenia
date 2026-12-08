    import React, { useState, useEffect } from 'react';
import { db, auth } from './firebase';
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, setDoc, getDoc } from 'firebase/firestore';
import { signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'firebase/auth';
import { ShoppingCart, Plus, Minus, Trash2, Lock, LogOut, Package, Users, Image as ImageIcon, Send, BarChart3, CheckCircle, DollarSign, Calendar } from 'lucide-react';

const WHATSAPP_ESPOSA = "50670076898";

const CATEGORIAS = [
  "Todas",
  "Rendimiento Físico",
  "Cabello",
  "Multivitamínicos",
  "Cuidado de la Piel",
  "Maquillaje",
  "Fragancias",
  "Promociones"
];

const comprimirImagen = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 700;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = img.width > MAX_WIDTH ? MAX_WIDTH : img.width;
        canvas.height = img.width > MAX_WIDTH ? img.height * scaleSize : img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

export default function App() {
  const [user, setUser] = useState(null);
  const [esAdminRuta, setEsAdminRuta] = useState(window.location.pathname === '/admin');
  const [productos, setProductos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [bannerUrl, setBannerUrl] = useState("");
  const [tarjetaFotoUrl, setTarjetaFotoUrl] = useState("");
  const [categoriaActiva, setCategoriaActiva] = useState("Todas");
  const [carrito, setCarrito] = useState([]);
  const [verCarrito, setVerCarrito] = useState(false);
  const [nombreCliente, setNombreCliente] = useState("");
  const [direccionCliente, setDireccionCliente] = useState("");
    const [tabAdmin, setTabAdmin] = useState("inventario");

  const [metodoPago, setMetodoPago] = useState("SINPE Móvil");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
const [nuevoCliente, setNuevoCliente] = useState({ nombre: "", telefono: "", productoId: "", productoManual: "", montoCompra: "", abonoInicial: "" });

  const [nuevoProd, setNuevoProd] = useState({ nombre: "", precio: "", categoria: "Rendimiento Físico", stock: 1, imagen: null });
  
  const [ventaRapida, setVentaRapida] = useState({ productoId: "", cantidad: 1, clienteId: "", montoAbonado: "" });
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    onAuthStateChanged(auth, (u) => setUser(u));
    const unsubProd = onSnapshot(collection(db, "productos"), (snap) => {
      setProductos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubCli = onSnapshot(collection(db, "clientes"), (snap) => {
      setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubVentas = onSnapshot(collection(db, "ventas"), (snap) => {
      const lista = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      lista.sort((a, b) => new Date(b.fechaISO || 0) - new Date(a.fechaISO || 0));
      setVentas(lista);
    });
    getDoc(doc(db, "config", "portada")).then((d) => {
      if (d.exists()) {
        if (d.data().url) setBannerUrl(d.data().url);
        if (d.data().tarjetaUrl) setTarjetaFotoUrl(d.data().tarjetaUrl);
      }
    });
    return () => { unsubProd(); unsubCli(); unsubVentas(); };
  }, []);
  const agregarAlCarrito = (prod) => {
    const existe = carrito.find(item => item.id === prod.id);
    if (existe) {
      if (existe.cantidad < prod.stock) {
        setCarrito(carrito.map(item => item.id === prod.id ? { ...item, cantidad: item.cantidad + 1 } : item));
      }
    } else {
      setCarrito([...carrito, { ...prod, cantidad: 1 }]);
    }
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + (Number(item.precio) * item.cantidad), 0);

  const enviarPedidoWhatsApp = () => {
    if (!nombreCliente.trim()) return alert("Por favor escribe tu nombre para el pedido.");
    let texto = `¡Hola Yessenia! Soy *${nombreCliente}*, me gustaría hacer este pedido de Farmasi:\n\n`;
    carrito.forEach(item => {
      texto += `• ${item.cantidad}x ${item.nombre} - ₡${(item.precio * item.cantidad).toLocaleString('es-CR')}\n`;
    });
    texto += `\n*Total a pagar: ₡${totalCarrito.toLocaleString('es-CR')}*`;
    texto += `\n*Método de pago:* ${metodoPago}`;
    if (direccionCliente.trim()) {
      texto += `\n*Entrega / Dirección:* ${direccionCliente}`;
    }
    const urlWa = "https://wa" + ".me/" + WHATSAPP_ESPOSA + "?text=" + encodeURIComponent(texto);
    window.open(urlWa, '_blank');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      alert("Correo o contraseña incorrectos");
    }
  };

  const subirBanner = async (e, tipo = "banner") => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendo(true);
    try {
      const imagenComprimida = await comprimirImagen(file);
      if (tipo === "tarjeta") {
        await setDoc(doc(db, "config", "portada"), { tarjetaUrl: imagenComprimida }, { merge: true });
        setTarjetaFotoUrl(imagenComprimida);
        alert("¡Foto de tarjeta de presentación actualizada!");
      } else {
        await setDoc(doc(db, "config", "portada"), { url: imagenComprimida }, { merge: true });
        setBannerUrl(imagenComprimida);
        alert("¡Banner de portada actualizado!");
      }
    } catch (err) {
      alert("Error al subir la foto. Intenta con otra imagen.");
    }
    setSubiendo(false);
  };

  const guardarProducto = async (e) => {
    e.preventDefault();
    if (!nuevoProd.nombre || !nuevoProd.precio || !nuevoProd.imagen) return alert("Completa todos los campos y elige una foto");
    setSubiendo(true);
    try {
      const imagenComprimida = await comprimirImagen(nuevoProd.imagen);
      await addDoc(collection(db, "productos"), {
        nombre: nuevoProd.nombre,
        precio: Number(nuevoProd.precio),
        categoria: nuevoProd.categoria,
        stock: Number(nuevoProd.stock),
        imagenUrl: imagenComprimida
      });
      setNuevoProd({ nombre: "", precio: "", categoria: "Rendimiento Físico", stock: 1, imagen: null });
      alert("¡Producto agregado al inventario y publicado en el catálogo!");
    } catch (err) {
      alert("Error al guardar el producto.");
    }
    setSubiendo(false);
  };
  const cambiarStock = async (id, stockActual, delta) => {
    const nuevo = Math.max(0, stockActual + delta);
    await updateDoc(doc(db, "productos", id), { stock: nuevo });
  };

  const registrarVenta = async (e) => {
    e.preventDefault();
    const prod = productos.find(p => p.id === ventaRapida.productoId);
    const cant = Number(ventaRapida.cantidad);
    if (!prod || cant <= 0) return alert("Selecciona un producto y cantidad válida.");
    if (prod.stock < cant) return alert("No hay suficiente stock disponible.");

    const totalVenta = Number(prod.precio) * cant;
    const abonado = ventaRapida.montoAbonado === "" ? totalVenta : Number(ventaRapida.montoAbonado);
    const clienteObj = clientes.find(c => c.id === ventaRapida.clienteId);
    const ahora = new Date();
    const fechaTexto = ahora.toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const mesClave = ahora.toLocaleDateString('es-CR', { month: 'long', year: 'numeric' });

    await updateDoc(doc(db, "productos", prod.id), { stock: prod.stock - cant });

    await addDoc(collection(db, "ventas"), {
      productoId: prod.id,
      productoNombre: prod.nombre,
      cantidad: cant,
      total: totalVenta,
      abonado: abonado,
      clienteId: clienteObj ? clienteObj.id : "",
      clienteNombre: clienteObj ? clienteObj.nombre : "Venta Contado / General",
      fecha: fechaTexto,
      mes: mesClave.charAt(0).toUpperCase() + mesClave.slice(1),
      fechaISO: ahora.toISOString()
    });

    if (clienteObj) {
      const nuevoTotalComprado = Number(clienteObj.totalComprado || 0) + totalVenta;
      const nuevoAbonoTotal = Number(clienteObj.abono || 0) + abonado;
      const nuevoSaldo = Math.max(0, nuevoTotalComprado - nuevoAbonoTotal);
      const historialActual = Array.isArray(clienteObj.historial) ? clienteObj.historial : [];
      await updateDoc(doc(db, "clientes", clienteObj.id), {
        totalComprado: nuevoTotalComprado,
        abono: nuevoAbonoTotal,
        saldo: nuevoSaldo,
        historial: [...historialActual, `${fechaTexto}: ${cant}x ${prod.nombre} (₡${totalVenta.toLocaleString('es-CR')})`]
      });
    }

    setVentaRapida({ productoId: "", cantidad: 1, clienteId: "", montoAbonado: "" });
    alert("¡Venta registrada! Inventario, catálogo y cuentas actualizados.");
  };
  const guardarCliente = async (e) => {
    e.preventDefault();
    if (!nuevoCliente.nombre || !nuevoCliente.telefono) return alert("Escribe el nombre y teléfono del cliente.");

    const prodObj = productos.find(p => p.id === nuevoCliente.productoId);
    const nombreProd = prodObj ? prodObj.nombre : (nuevoCliente.productoManual.trim() || "");
    const precioCompra = prodObj ? Number(prodObj.precio) : Number(nuevoCliente.montoCompra || 0);
    const abonoInit = Number(nuevoCliente.abonoInicial || 0);
    const saldoInicial = Math.max(0, precioCompra - abonoInit);
    const fechaTexto = new Date().toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const mesClave = new Date().toLocaleDateString('es-CR', { month: 'long', year: 'numeric' });

    const historialInicial = [];
    if (nombreProd && precioCompra > 0) {
      historialInicial.push(`${fechaTexto}: Compró ${nombreProd} (₡${precioCompra.toLocaleString('es-CR')})`);
    }
    if (abonoInit > 0) {
      historialInicial.push(`${fechaTexto}: Pago inicial / Abono ₡${abonoInit.toLocaleString('es-CR')}`);
    }

    const docRef = await addDoc(collection(db, "clientes"), {
      nombre: nuevoCliente.nombre,
      telefono: nuevoCliente.telefono,
      totalComprado: precioCompra,
      abono: abonoInit,
      saldo: saldoInicial,
      fechaCancelado: (saldoInicial === 0 && precioCompra > 0) ? fechaTexto : "",
      historial: historialInicial
    });

    if (prodObj && prodObj.stock > 0) {
      await updateDoc(doc(db, "productos", prodObj.id), { stock: prodObj.stock - 1 });
    }

    if (precioCompra > 0) {
      await addDoc(collection(db, "ventas"), {
        productoId: prodObj ? prodObj.id : "",
        productoNombre: nombreProd || "Compra directa cliente",
        cantidad: 1,
        total: precioCompra,
        abonado: abonoInit,
        clienteId: docRef.id,
        clienteNombre: nuevoCliente.nombre,
        fecha: fechaTexto,
        mes: mesClave.charAt(0).toUpperCase() + mesClave.slice(1),
        fechaISO: new Date().toISOString()
      });
    }

    setNuevoCliente({ nombre: "", telefono: "", productoId: "", productoManual: "", montoCompra: "", abonoInicial: "" });
    alert("¡Cliente y compra registrados!");
  };
  const agregarCompraACliente = async (cliente) => {
    const desc = prompt(`¿Qué producto compró ${cliente.nombre}?`);
    if (!desc) return;
    const montoStr = prompt(`¿Cuál es el precio total en colones (₡) de "${desc}"?`);
    if (!montoStr || isNaN(montoStr) || Number(montoStr) <= 0) return;

    const monto = Number(montoStr);
    const nuevoTotal = Number(cliente.totalComprado || 0) + monto;
    const abonadoActual = Number(cliente.abono || 0);
    const nuevoSaldo = Math.max(0, nuevoTotal - abonadoActual);
    const fechaTexto = new Date().toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const historialActual = Array.isArray(cliente.historial) ? cliente.historial : [];

    await updateDoc(doc(db, "clientes", cliente.id), {
      totalComprado: nuevoTotal,
      saldo: nuevoSaldo,
      fechaCancelado: "",
      historial: [...historialActual, `${fechaTexto}: Compró ${desc} (₡${monto.toLocaleString('es-CR')})`]
    });
  };

  const registrarAbonoCliente = async (cliente) => {
    const montoStr = prompt(`¿Cuánto abona ${cliente.nombre} hoy en colones (₡)?\nSaldo pendiente actual: ₡${Number(cliente.saldo || 0).toLocaleString('es-CR')}`);
    if (!montoStr || isNaN(montoStr) || Number(montoStr) <= 0) return;
    const monto = Number(montoStr);
    const nuevoAbono = Number(cliente.abono || 0) + monto;
    const totalComp = Number(cliente.totalComprado || 0);
    const nuevoSaldo = Math.max(0, totalComp - nuevoAbono);
    const fechaTexto = new Date().toLocaleDateString('es-CR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const historialActual = Array.isArray(cliente.historial) ? cliente.historial : [];
    const yaCancelado = nuevoSaldo === 0 && totalComp > 0;

    await updateDoc(doc(db, "clientes", cliente.id), {
      abono: nuevoAbono,
      saldo: nuevoSaldo,
      fechaCancelado: yaCancelado ? (cliente.fechaCancelado || fechaTexto) : "",
      historial: [
        ...historialActual,
        `${fechaTexto}: Abonó ₡${monto.toLocaleString('es-CR')}${yaCancelado ? " (¡Cuenta cancelada!)" : ""}`
      ]
    });
  };


  const ventasPorMes = ventas.reduce((acc, v) => {
    const mes = v.mes || "Sin fecha";
    if (!acc[mes]) acc[mes] = { total: 0, cobrado: 0, unidades: 0, cantidadVentas: 0 };
    acc[mes].total += Number(v.total || 0);
    acc[mes].cobrado += Number(v.abonado || 0);
    acc[mes].unidades += Number(v.cantidad || 0);
    acc[mes].cantidadVentas += 1;
    return acc;
  }, {});

  if (esAdminRuta) {
    if (!user) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-rose-50 p-4">
          <form onSubmit={handleLogin} className="bg-white p-8 rounded-2xl shadow-md w-full max-w-sm space-y-4">
            <div className="flex justify-center text-rose-600"><Lock size={40} /></div>
            <h2 className="text-xl font-bold text-center text-gray-800">Admin - Farmasi con Yessenia</h2>
            <input type="email" placeholder="Correo" className="w-full border p-2 rounded" value={email} onChange={e => setEmail(e.target.value)} required />
            <input type="password" placeholder="Contraseña" className="w-full border p-2 rounded" value={password} onChange={e => setPassword(e.target.value)} required />
            <button className="w-full bg-rose-600 text-white py-2 rounded font-semibold hover:bg-rose-700">Entrar</button>
            <button type="button" onClick={() => setEsAdminRuta(false)} className="w-full text-sm text-gray-500 underline">Volver a la tienda</button>
          </form>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gray-50 pb-12">
        <header className="bg-rose-700 text-white p-4 flex justify-between items-center shadow">
          <h1 className="font-bold text-lg">Panel de Control - Yessenia</h1>
          <div className="flex gap-3">
            <button onClick={() => setEsAdminRuta(false)} className="text-sm bg-rose-800 px-3 py-1 rounded">Ver Tienda</button>
            <button onClick={() => signOut(auth)} className="flex items-center gap-1 text-sm bg-black/30 px-3 py-1 rounded"><LogOut size={16}/> Salir</button>
          </div>
        </header>

        <div className="max-w-5xl mx-auto mt-6 px-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-1.5 rounded-xl shadow-sm mb-6">
            <button onClick={() => setTabAdmin("inventario")} className={`py-2 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 text-xs sm:text-sm ${tabAdmin === "inventario" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <Package size={16}/> 1. Inventario y Ventas
            </button>
            <button onClick={() => setTabAdmin("clientes")} className={`py-2 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 text-xs sm:text-sm ${tabAdmin === "clientes" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <Users size={16}/> 2. Clientes
            </button>
            <button onClick={() => setTabAdmin("tarjeta")} className={`py-2 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 text-xs sm:text-sm ${tabAdmin === "tarjeta" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <ImageIcon size={16}/> 3. Presentación
            </button>
            <button onClick={() => setTabAdmin("estadisticas")} className={`py-2 px-2 rounded-lg font-medium flex items-center justify-center gap-1.5 text-xs sm:text-sm ${tabAdmin === "estadisticas" ? "bg-rose-600 text-white" : "text-gray-600"}`}>
              <BarChart3 size={16}/> 4. Estadísticas
            </button>
          </div>

          {tabAdmin === "inventario" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form onSubmit={guardarProducto} className="bg-white p-5 rounded-xl shadow-sm space-y-3">
                  <h3 className="font-bold text-gray-800 border-b pb-2">Ingreso de Producto (Actualiza Catálogo)</h3>
                  <input type="text" placeholder="Nombre del producto (ej. Café Nutriplus)" className="w-full border p-2 rounded text-sm" value={nuevoProd.nombre} onChange={e => setNuevoProd({...nuevoProd, nombre: e.target.value})} />
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" placeholder="Precio (₡)" className="border p-2 rounded text-sm" value={nuevoProd.precio} onChange={e => setNuevoProd({...nuevoProd, precio: e.target.value})} />


                    <input type="number" placeholder="Cantidad inicial" className="border p-2 rounded text-sm" value={nuevoProd.stock} onChange={e => setNuevoProd({...nuevoProd, stock: e.target.value})} />
                  </div>
                  <select className="w-full border p-2 rounded text-sm" value={nuevoProd.categoria} onChange={e => setNuevoProd({...nuevoProd, categoria: e.target.value})}>
                    {CATEGORIAS.filter(c => c !== "Todas").map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Foto (aparecerá en pantalla cliente):</label>
                    <input type="file" accept="image/*" onChange={e => setNuevoProd({...nuevoProd, imagen: e.target.files?.[0]})} className="text-xs" />

                  </div>
                  <button disabled={subiendo} className="w-full bg-rose-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-rose-700">
                    {subiendo ? "Subiendo..." : "+ Guardar en Inventario y Catálogo"}
                  </button>
                </form>

                <form onSubmit={registrarVenta} className="bg-white p-5 rounded-xl shadow-sm space-y-3 border-l-4 border-green-600">
                  <h3 className="font-bold text-gray-800 border-b pb-2">Registrar Salida / Venta</h3>
                  <select className="w-full border p-2 rounded text-sm" value={ventaRapida.productoId} onChange={e => setVentaRapida({...ventaRapida, productoId: e.target.value})} required>
                    <option value="">-- Selecciona producto vendido --</option>
                    {productos.filter(p => p.stock > 0).map(p => (
                      <option key={p.id} value={p.id}>{p.nombre} (Stock: {p.stock}) - ₡{Number(p.precio).toLocaleString('es-CR')}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500">Cantidad:</label>
                      <input type="number" min="1" className="w-full border p-2 rounded text-sm" value={ventaRapida.cantidad} onChange={e => setVentaRapida({...ventaRapida, cantidad: e.target.value})} required />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500">Abono recibido (₡):</label>
                      <input type="number" placeholder="Vacío = pago total" className="w-full border p-2 rounded text-sm" value={ventaRapida.montoAbonado} onChange={e => setVentaRapida({...ventaRapida, montoAbonado: e.target.value})} />
                    </div>
                  </div>
                  <select className="w-full border p-2 rounded text-sm" value={ventaRapida.clienteId} onChange={e => setVentaRapida({...ventaRapida, clienteId: e.target.value})}>
                    <option value="">Cliente de contado (Sin cuenta)</option>
                    {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre} ({c.telefono})</option>)}
                  </select>
                  <button className="w-full bg-green-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-green-700">
                    Registrar Venta y Descontar Stock
                  </button>
                </form>
              </div>
              <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
                <div className="p-4 border-b font-bold text-gray-800">Stock Actual en Tiempo Real</div>
                <table className="w-full text-left border-collapse">
                  <thead className="bg-gray-100 text-gray-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Producto</th>
                      <th className="p-3">Precio</th>
                      <th className="p-3 text-center">Disponible</th>
                      <th className="p-3 text-right">Borrar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y text-sm">
                    {productos.map(p => (
                      <tr key={p.id}>
                        <td className="p-3 flex items-center gap-2.5">
                          <img src={p.imagenUrl} alt={p.nombre} className="w-10 h-10 rounded object-cover bg-gray-100" />
                          <div>
                            <p className="font-medium">{p.nombre}</p>
                            <span className="text-xs text-gray-400">{p.categoria}</span>
                          </div>
                        </td>
                        <td className="p-3">₡{Number(p.precio).toLocaleString('es-CR')}</td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => cambiarStock(p.id, p.stock, -1)} className="p-1 bg-gray-200 rounded"><Minus size={14}/></button>
                            <span className={`font-bold px-2 ${p.stock === 0 ? "text-red-600" : "text-green-700"}`}>{p.stock}</span>
                            <button onClick={() => cambiarStock(p.id, p.stock, 1)} className="p-1 bg-gray-200 rounded"><Plus size={14}/></button>
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <button onClick={() => deleteDoc(doc(db, "productos", p.id))} className="text-red-500 p-1"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
                <div className="p-4 border-b font-bold text-gray-800 flex items-center gap-2">
                  <Calendar size={18} className="text-rose-600"/> Historial de Ventas con Fechas
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 text-gray-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Fecha</th>
                      <th className="p-3">Producto</th>
                      <th className="p-3">Cliente</th>
                      <th className="p-3">Total</th>
                      <th className="p-3">Abonado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {ventas.map(v => (
                      <tr key={v.id}>
                        <td className="p-3 text-xs text-gray-500">{v.fecha}</td>
                        <td className="p-3 font-medium">{v.cantidad}x {v.productoNombre}</td>
                        <td className="p-3 text-gray-600">{v.clienteNombre}</td>
                        <td className="p-3 font-bold">₡{Number(v.total).toLocaleString('es-CR')}</td>
                        <td className="p-3 text-green-600 font-semibold">₡{Number(v.abonado).toLocaleString('es-CR')}</td>
                      </tr>
                    ))}
                  </tbody>
          
                </table>
              </div>
            </div>
          )}
          
                    {tabAdmin === "clientes" && (
            <div className="space-y-6">
              <form onSubmit={guardarCliente} className="bg-white p-5 rounded-xl shadow-sm space-y-3 border-l-4 border-rose-600">
                <h3 className="font-bold text-gray-800 border-b pb-2">Registrar Nuevo Cliente y Compra</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input type="text" placeholder="Nombre del cliente *" className="border p-2 rounded text-sm" value={nuevoCliente.nombre} onChange={e => setNuevoCliente({...nuevoCliente, nombre: e.target.value})} required />
                  <input type="tel" placeholder="Teléfono (ej. 88888888) *" className="border p-2 rounded text-sm" value={nuevoCliente.telefono} onChange={e => setNuevoCliente({...nuevoCliente, telefono: e.target.value})} required />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select className="border p-2 rounded text-sm bg-white" value={nuevoCliente.productoId} onChange={e => setNuevoCliente({...nuevoCliente, productoId: e.target.value, productoManual: "", montoCompra: ""})}>
                    <option value="">-- Elegir producto de inventario --</option>
                    {productos.map(p => (
                      <option key={p.id} value={p.id}>{p.nombre} - ₡{Number(p.precio).toLocaleString('es-CR')}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="O escribe producto manual"
                    disabled={!!nuevoCliente.productoId}
                    className="border p-2 rounded text-sm disabled:bg-gray-100"
                    value={nuevoCliente.productoManual}
                    onChange={e => setNuevoCliente({...nuevoCliente, productoManual: e.target.value})}
                  />
                  <input
                    type="number"
                    placeholder="Precio manual (₡)"
                    disabled={!!nuevoCliente.productoId}
                    className="border p-2 rounded text-sm disabled:bg-gray-100"
                    value={nuevoCliente.montoCompra}
                    onChange={e => setNuevoCliente({...nuevoCliente, montoCompra: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <input type="number" placeholder="Pago inicial / Abono hoy (₡)" className="border p-2 rounded text-sm" value={nuevoCliente.abonoInicial} onChange={e => setNuevoCliente({...nuevoCliente, abonoInicial: e.target.value})} />
                  <button className="bg-rose-600 text-white rounded-lg font-bold py-2.5 text-sm hover:bg-rose-700">+ Guardar Cliente y Cuenta</button>
                </div>
              </form>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {clientes.map(c => {
                  const saldo = Number(c.saldo || 0);
                  const cancelado = saldo === 0 && Number(c.totalComprado || 0) > 0;
                  return (
                    <div key={c.id} className="bg-white p-4 rounded-xl shadow-sm border space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h4 className="font-bold text-gray-800 text-base">{c.nombre}</h4>
                          <a href={"https://wa" + ".me/506" + c.telefono} target="_blank" rel="noreferrer" className="text-xs text-green-600 underline font-medium">WhatsApp: {c.telefono}</a>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {cancelado ? (
                            <span className="bg-green-100 text-green-700 text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                              <CheckCircle size={13}/> Cancelado {c.fechaCancelado ? `(${c.fechaCancelado})` : ""}
                            </span>
                          ) : saldo > 0 ? (
                            <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2.5 py-1 rounded-full">Pendiente</span>
                          ) : (
                            <span className="bg-gray-100 text-gray-600 text-xs font-semibold px-2.5 py-1 rounded-full">Sin compras</span>
                          )}
                          <button onClick={() => deleteDoc(doc(db, "clientes", c.id))} className="text-red-400 hover:text-red-600"><Trash2 size={15}/></button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-gray-50 p-2.5 rounded-lg text-center text-xs">
                        <div>
                          <span className="text-gray-500 block">Total Compras</span>
                          <span className="font-bold text-gray-800">₡{Number(c.totalComprado || 0).toLocaleString('es-CR')}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">Abonado</span>
                          <span className="font-bold text-green-600">₡{Number(c.abono || 0).toLocaleString('es-CR')}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">Saldo Pendiente</span>
                          <span className={`font-bold ${saldo > 0 ? "text-amber-600" : "text-green-600"}`}>₡{saldo.toLocaleString('es-CR')}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => agregarCompraACliente(c)} className="bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold py-1.5 rounded-lg text-xs flex items-center justify-center gap-1">
                          <Plus size={14}/> Otra Compra
                        </button>
                        <button onClick={() => registrarAbonoCliente(c)} className="bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold py-1.5 rounded-lg text-xs flex items-center justify-center gap-1">
                          <DollarSign size={14}/> Registrar Abono
                        </button>
                      </div>

                      {Array.isArray(c.historial) && c.historial.length > 0 && (
                        <div className="border-t pt-2">
                          <p className="text-[11px] font-semibold text-gray-500 mb-1">Historial de compras y abonos:</p>
                          <ul className="text-xs text-gray-600 space-y-0.5 max-h-28 overflow-y-auto">
                            {c.historial.map((item, idx) => <li key={idx}>• {item}</li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tabAdmin === "tarjeta" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
                <h3 className="font-bold text-gray-800">Foto para Tarjeta de Presentación (Pantalla Cliente)</h3>
                <p className="text-xs text-gray-500">Sube tu foto o logo personal para que aparezca en tu tarjeta de presentación al inicio de la tienda.</p>
                <input type="file" accept="image/*" onChange={(e) => subirBanner(e, "tarjeta")} className="text-sm" />
                {tarjetaFotoUrl && <img src={tarjetaFotoUrl} alt="Tarjeta" className="w-24 h-24 rounded-full object-cover border-2 border-rose-500 mt-2" />}
              </div>

              <div className="bg-white p-5 rounded-xl shadow-sm space-y-3">
                <h3 className="font-bold text-gray-800">Banner de Fondo de Portada</h3>
                <p className="text-xs text-gray-500">Imagen ancha de fondo en la parte superior del catálogo.</p>
                <input type="file" accept="image/*" onChange={(e) => subirBanner(e, "banner")} className="text-sm" />
                {subiendo && <p className="text-xs text-rose-600">Subiendo imagen...</p>}
              </div>
            </div>
          )}


          {tabAdmin === "estadisticas" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-rose-600">
                  <p className="text-xs text-gray-500 uppercase">Total Vendido Histórico</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">
                    ₡{ventas.reduce((a, b) => a + Number(b.total || 0), 0).toLocaleString('es-CR')}
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-green-600">
                  <p className="text-xs text-gray-500 uppercase">Total Cobrado / Abonado</p>
                  <p className="text-2xl font-bold text-green-700 mt-1">
                    ₡{ventas.reduce((a, b) => a + Number(b.abonado || 0), 0).toLocaleString('es-CR')}
                  </p>
                </div>
                <div className="bg-white p-5 rounded-xl shadow-sm border-l-4 border-amber-500">
                  <p className="text-xs text-gray-500 uppercase">Cuentas por Cobrar (Clientes)</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">
                    ₡{clientes.reduce((a, b) => a + Number(b.saldo || 0), 0).toLocaleString('es-CR')}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
                <div className="p-4 border-b font-bold text-gray-800">Resumen de Ventas por Mes</div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-100 text-gray-700 text-xs uppercase">
                    <tr>
                      <th className="p-3">Mes</th>
                      <th className="p-3">Ventas Realizadas</th>
                      <th className="p-3">Productos Vendidos</th>
                      <th className="p-3">Total Facturado</th>
                      <th className="p-3">Dinero Ingresado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {Object.entries(ventasPorMes).map(([mes, datos]) => (
                      <tr key={mes}>
                        <td className="p-3 font-bold text-rose-700">{mes}</td>
                        <td className="p-3">{datos.cantidadVentas}</td>
                        <td className="p-3">{datos.unidades} uds.</td>
                        <td className="p-3 font-bold">₡{datos.total.toLocaleString('es-CR')}</td>
                        <td className="p-3 text-green-600 font-semibold">₡{datos.cobrado.toLocaleString('es-CR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
  const productosFiltrados = categoriaActiva === "Todas"
    ? productos
    : productos.filter(p => p.categoria === categoriaActiva);

  return (
    <div className="min-h-screen bg-neutral-50">
      <nav className="bg-white shadow-sm sticky top-0 z-20 px-4 py-3 flex justify-between items-center">
        <div>
          <span className="font-bold text-lg sm:text-xl text-rose-700 tracking-tight">Farmasi con Yessenia</span>
          <span className="block text-[10px] text-gray-500 uppercase tracking-widest">Beauty Influencer CR</span>
        </div>
        <button onClick={() => setVerCarrito(true)} className="relative bg-rose-600 text-white px-4 py-2 rounded-full flex items-center gap-2 font-medium shadow">
          <ShoppingCart size={18} />
          <span>₡{totalCarrito.toLocaleString('es-CR')}</span>
          {carrito.length > 0 && (
            <span className="bg-white text-rose-600 text-xs font-bold px-2 py-0.5 rounded-full">
              {carrito.reduce((a, b) => a + b.cantidad, 0)}
            </span>
          )}
        </button>
      </nav>

      <div className="relative h-64 sm:h-80 w-full bg-gradient-to-r from-rose-900 via-rose-700 to-pink-700 overflow-hidden">
        {bannerUrl && <img src={bannerUrl} alt="Portada" className="w-full h-full object-cover opacity-75" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end p-4 sm:p-8">
          <div className="max-w-4xl mx-auto w-full bg-white/95 backdrop-blur-sm rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col sm:flex-row items-center gap-4 border border-rose-100">
            {tarjetaFotoUrl ? (
              <img src={tarjetaFotoUrl} alt="Yessenia" className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-rose-600 shadow-md shrink-0" />
            ) : (
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-2xl border-4 border-rose-600 shrink-0">
                FY
              </div>
            )}
            <div className="text-center sm:text-left flex-1">
              <span className="inline-block bg-rose-100 text-rose-700 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1">
                Tarjeta de Presentación • Asesora Oficial
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Farmasi con Yessenia</h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-0.5">Nutrición, cuidado de la piel, maquillaje y fragancias con entrega en Costa Rica.</p>
            </div>
            <a
              href={"https://wa" + ".me/" + WHATSAPP_ESPOSA}
              target="_blank"
              rel="noreferrer"
              className="bg-green-600 hover:bg-green-700 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow flex items-center gap-1.5 shrink-0"
            >
              <Send size={15}/> Contactar
            </a>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-4 flex gap-2 overflow-x-auto">
        {CATEGORIAS.map(cat => (
          <button
            key={cat}
            onClick={() => setCategoriaActiva(cat)}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap font-medium transition ${
              categoriaActiva === cat ? "bg-rose-600 text-white shadow-sm" : "bg-white text-gray-700 border"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <main className="max-w-6xl mx-auto px-4 pb-16 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {productosFiltrados.map(prod => (
          <div key={prod.id} className="bg-white rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between border border-gray-100">
            <div>
              <div className="relative h-44 bg-gray-100">
                <img src={prod.imagenUrl} alt={prod.nombre} className="w-full h-full object-cover" />
                {prod.stock === 0 && (
                  <span className="absolute top-2 left-2 bg-gray-900/80 text-white text-xs px-2 py-1 rounded">Agotado</span>
                )}
              </div>
              <div className="p-3">
                <span className="text-[11px] text-rose-600 font-semibold">{prod.categoria}</span>
                <h3 className="font-semibold text-gray-800 text-sm line-clamp-2">{prod.nombre}</h3>
                <p className="text-lg font-bold text-gray-900 mt-1">₡{Number(prod.precio).toLocaleString('es-CR')}</p>
              </div>
            </div>
            <div className="p-3 pt-0">
              <button
                disabled={prod.stock === 0}
                onClick={() => agregarAlCarrito(prod)}
                className={`w-full py-2 rounded-xl text-sm font-semibold transition ${
                  prod.stock === 0
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                }`}
              >
                {prod.stock === 0 ? "Sin existencias" : "+ Agregar"}
              </button>
            </div>
          </div>
        ))}
      </main>

      <footer className="text-center py-6 text-xs text-gray-400 border-t">
        <p>Farmasi con Yessenia - Distribuidora Independiente Costa Rica</p>
        <button onClick={() => setEsAdminRuta(true)} className="mt-2 text-gray-300 hover:text-gray-500">Admin</button>
      </footer>

      {verCarrito && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col justify-between p-5">
            <div>
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-lg">Tu Carrito de Compras</h3>
                <button onClick={() => setVerCarrito(false)} className="text-gray-500 font-bold text-xl">✕</button>
              </div>
              {carrito.length === 0 ? (
                <p className="text-gray-500 text-center mt-10">Aún no has agregado productos.</p>
              ) : (
                <div className="mt-4 space-y-3 max-h-[50vh] overflow-y-auto">
                  {carrito.map(item => (
                    <div key={item.id} className="flex justify-between items-center border-b pb-2">
                      <div>
                        <p className="font-medium text-sm">{item.nombre}</p>
                        <p className="text-xs text-gray-500">{item.cantidad} x ₡{Number(item.precio).toLocaleString('es-CR')}</p>
                      </div>
                      <button onClick={() => setCarrito(carrito.filter(i => i.id !== item.id))} className="text-red-500"><Trash2 size={16}/></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {carrito.length > 0 && (
              <div className="border-t pt-4 space-y-2.5">
                <div className="flex justify-between font-bold text-lg">
                  <span>Total:</span>
                  <span>₡{totalCarrito.toLocaleString('es-CR')}</span>
                </div>
                <input
                  type="text"
                  placeholder="Tu nombre completo *"
                  className="w-full border p-2 rounded-lg text-sm"
                  value={nombreCliente}
                  onChange={e => setNombreCliente(e.target.value)}
                />
                <input
                  type="text"
                  placeholder="Dirección o punto de entrega (opcional)"
                  className="w-full border p-2 rounded-lg text-sm"
                  value={direccionCliente}
                  onChange={e => setDireccionCliente(e.target.value)}
                />
                <select
                  className="w-full border p-2 rounded-lg text-sm bg-white"
                  value={metodoPago}
                  onChange={e => setMetodoPago(e.target.value)}
                >
                  <option value="SINPE Móvil">Pago por SINPE Móvil</option>
                  <option value="Efectivo contra entrega">Efectivo contra entrega</option>
                  <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                </select>
                <button
                  onClick={enviarPedidoWhatsApp}
                  className="w-full bg-green-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-green-700"
                >
                  <Send size={18} /> Enviar Pedido por WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
